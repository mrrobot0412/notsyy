"""
Planner Agent - Creates prioritized study plans for tutor sessions.
Uses LangGraph for state management.
"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

from .base import BaseAgent
from .. import utils


class PlannerState(BaseModel):
    """State for Planner Agent"""
    weak_topics: List[str] = Field(default_factory=list)
    available_minutes: int = 0
    topic_analysis: List[Dict[str, Any]] = Field(default_factory=list)
    final_plan: List[Dict[str, Any]] = Field(default_factory=list)
    error: Optional[str] = None


class PlannerAgent(BaseAgent):
    """
    Planner Agent - Analyzes weak topics and creates a prioritized study plan.

    Nodes:
    - analyze_topics: Analyze each topic for complexity and importance
    - allocate_time: Distribute available time across topics
    - generate_plan: Create final prioritized plan
    """

    def __init__(self):
        super().__init__("gemini-2.0-flash")
        self.schema = {
            "type": "object",
            "properties": {
                "plan": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "topic": {"type": "string"},
                            "estimated_minutes": {"type": "number"},
                            "priority": {"type": "number"},
                            "complexity": {"type": "string", "enum": ["easy", "medium", "hard"]},
                            "learning_objectives": {"type": "array", "items": {"type": "string"}}
                        },
                        "required": ["topic", "estimated_minutes", "priority", "complexity"]
                    }
                }
            },
            "required": ["plan"]
        }

    def get_system_prompt(self) -> str:
        return """You are a Study Planner Agent. Your job is to create a personalized, prioritized learning plan for students.

Responsibilities:
1. Analyze the user's weak topics
2. Assess complexity of each topic (easy/medium/hard)
3. Distribute available time proportionally
4. Set clear learning objectives for each topic
5. Prioritize topics based on prerequisites and importance

Output format:
- Return a JSON array with topic names, time allocations, priorities
- Priority 1 = highest priority
- Consider topic dependencies (some topics build on others)"""

    def define_graph(self) -> StateGraph:
        """Define the Planner agent graph"""
        graph = StateGraph(PlannerState)

        # Add nodes
        graph.add_node("analyze", self._analyze_topics)
        graph.add_node("allocate", self._allocate_time)
        graph.add_node("generate", self._generate_plan)

        # Define edges
        graph.set_entry_point("analyze")
        graph.add_edge("analyze", "allocate")
        graph.add_edge("allocate", "generate")
        graph.add_edge("generate", END)

        return graph

    def _analyze_topics(self, state: PlannerState) -> PlannerState:
        """Analyze each topic for complexity"""
        topics = state.weak_topics

        if not topics:
            state.error = "No topics provided"
            return state

        # Create analysis prompt
        topic_list = "\n".join([f"- {t}" for t in topics])
        prompt = f"""Analyze these topics for complexity and learning requirements:

{topic_list}

For each topic, provide:
1. Estimated complexity (easy/medium/hard)
2. Key prerequisites
3. Main learning objectives

Return as JSON array with: topic, complexity, prerequisites[], objectives[]"""

        try:
            response = utils.generate_json(
                [
                    {"role": "system", "content": self.get_system_prompt()},
                    {"role": "user", "content": prompt}
                ],
                schema={
                    "type": "object",
                    "properties": {
                        "analysis": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "topic": {"type": "string"},
                                    "complexity": {"type": "string", "enum": ["easy", "medium", "hard"]},
                                    "prerequisites": {"type": "array", "items": {"type": "string"}},
                                    "objectives": {"type": "array", "items": {"type": "string"}}
                                },
                                "required": ["topic", "complexity", "prerequisites", "objectives"]
                            }
                        }
                    },
                    "required": ["analysis"]
                },
                temperature=0.3
            )

            state.topic_analysis = response.get("analysis", [])
        except Exception as e:
            state.error = f"Analysis failed: {str(e)}"

        return state

    def _allocate_time(self, state: PlannerState) -> PlannerState:
        """Allocate time based on complexity"""
        total_minutes = state.available_minutes
        analysis = state.topic_analysis

        if not analysis:
            return state

        # Calculate time weights
        complexity_weights = {"easy": 1.0, "medium": 1.5, "hard": 2.0}
        total_weight = sum(complexity_weights.get(a.get("complexity", "medium"), 1.5) for a in analysis)

        for item in analysis:
            weight = complexity_weights.get(item.get("complexity", "medium"), 1.5)
            allocated = int((weight / total_weight) * total_minutes)
            item["allocated_minutes"] = max(5, allocated)  # Minimum 5 minutes

        state.topic_analysis = analysis
        return state

    def _generate_plan(self, state: PlannerState) -> PlannerState:
        """Generate final prioritized plan"""
        analysis = state.topic_analysis

        if not analysis:
            state.error = "No analysis available"
            return state

        # Sort by priority (harder topics first, then by prerequisites)
        sorted_topics = sorted(
            analysis,
            key=lambda x: (
                -{"hard": 3, "medium": 2, "easy": 1}.get(x.get("complexity"), 2),
                len(x.get("prerequisites", []))
            )
        )

        # Generate final plan
        plan = []
        for idx, topic in enumerate(sorted_topics):
            topic_name = topic.get("topic")
            objectives = topic.get("objectives", [])

            # If single topic with no objectives, generate default subtopics
            if len(state.weak_topics) == 1 and not objectives:
                objectives = self._generate_default_objectives(topic_name)

            plan.append({
                "topic": topic_name,
                "estimated_minutes": topic.get("allocated_minutes", 10),
                "priority": idx + 1,
                "complexity": topic.get("complexity", "medium"),
                "learning_objectives": objectives
            })

        state.final_plan = plan
        return state

    def _generate_default_objectives(self, topic: str) -> List[str]:
        """Generate default learning objectives for a topic"""
        # Common subtopic patterns
        default_patterns = [
            f"{topic} - Introduction",
            f"{topic} - Fundamentals",
            f"{topic} - Core Concepts",
            f"{topic} - Practical Applications",
            f"{topic} - Advanced Topics"
        ]
        return default_patterns

    def run(self, weak_topics: List[str], available_minutes: int) -> Dict[str, Any]:
        """Run the planner agent"""
        state = PlannerState(
            weak_topics=weak_topics,
            available_minutes=available_minutes
        )

        # Execute the graph without checkpointer (simpler flow)
        graph = self.define_graph()
        compiled = graph.compile()

        try:
            result = compiled.invoke(state)
        except Exception as e:
            print(f"PLANNER invoke error: {e}")
            raise Exception(f"Planner failed: {str(e)}")

        result = PlannerState(**result)

        if result.error:
            raise Exception(result.error)

        # If single topic, convert learning_objectives to subtopics
        if len(weak_topics) == 1 and result.final_plan:
            main_topic = weak_topics[0]
            main_plan = result.final_plan[0]
            objectives = main_plan.get("learning_objectives", [])

            if objectives:
                # Convert objectives to subtopics
                subtopics = []
                for idx, obj in enumerate(objectives):
                    subtopics.append({
                        "topic": obj,
                        "estimated_minutes": max(5, main_plan.get("estimated_minutes", 10) // len(objectives)),
                        "priority": idx + 1,
                        "complexity": main_plan.get("complexity", "medium"),
                        "learning_objectives": [obj],
                        "parent_topic": main_topic
                    })
                result.final_plan = subtopics

        return {
            "plan": result.final_plan,
            "total_minutes": available_minutes,
            "topics_analyzed": len(result.topic_analysis)
        }