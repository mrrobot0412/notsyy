"""
Study Session Agent - Orchestrates the complete study loop.
Manages: planner → teacher → quiz → evaluate loop across subtopics.
"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

from .base import BaseAgent
from .planner import PlannerAgent
from .teacher import TeacherAgent
from .quiz import QuizAgent
from .evaluator import EvaluatorAgent
from .. import utils


class SessionState(BaseModel):
    """State for Study Session Agent"""
    topic: str = ""
    subtopics: List[str] = Field(default_factory=list)
    current_index: int = 0
    current_subtopic: str = ""
    teaching_content: str = ""
    quiz_questions: List[Dict[str, Any]] = Field(default_factory=list)
    quiz_responses: List[str] = Field(default_factory=list)
    evaluation_result: Optional[Dict[str, Any]] = None
    session_complete: bool = False
    error: Optional[str] = None


class StudySessionAgent(BaseAgent):
    """
    Study Session Orchestrator - Manages the full study loop.

    Flow:
    1. Planner divides topic into subtopics
    2. Loop for each subtopic:
       - Teacher teaches subtopic
       - Quiz generates questions
       - (Pause for user answers)
       - Evaluator grades responses
       - Check progress → next subtopic or end
    """

    def __init__(self):
        super().__init__("gemini-2.0-flash")
        self.planner = PlannerAgent()
        self.teacher = TeacherAgent()
        self.quiz = QuizAgent()
        self.evaluator = EvaluatorAgent()

    def get_system_prompt(self) -> str:
        return """You are a Study Session Orchestrator. You manage the flow between
teaching agents to help students learn a topic systematically.

Your role:
1. Coordinate subtopic progression
2. Ensure each subtopic gets taught, quizzed, and evaluated
3. Track progress through the study session"""

    def define_graph(self) -> StateGraph:
        """Define the study session graph"""
        graph = StateGraph(SessionState)

        # Nodes
        graph.add_node("plan_topics", self._plan_subtopics)
        graph.add_node("teach", self._teach_subtopic)
        graph.add_node("quiz", self._generate_quiz)
        graph.add_node("evaluate", self._evaluate_subtopic)
        graph.add_node("check_progress", self._check_progress)

        # Edges
        graph.set_entry_point("plan_topics")
        graph.add_edge("plan_topics", "teach")
        graph.add_edge("teach", "quiz")
        graph.add_edge("quiz", "check_progress")
        graph.add_edge("evaluate", "check_progress")

        return graph

    def _plan_subtopics(self, state: SessionState) -> SessionState:
        """Use planner to divide main topic into subtopics"""
        topic = state.topic

        try:
            # Use planner to get analysis - it will break down the topic
            result = self.planner.run(
                weak_topics=[topic],
                available_minutes=30  # Default, just for analysis
            )

            # Extract subtopics from planner's output
            # The planner returns a plan with one entry - extract its objectives as subtopics
            if result.get("plan") and len(result["plan"]) > 0:
                plan = result["plan"][0]
                # Use learning_objectives as subtopics, or fallback to topic breakdown
                subtopics = plan.get("learning_objectives", [])
                if not subtopics:
                    # Fallback: create subtopic from the main topic + complexity
                    subtopics = [f"{topic} - {plan.get('complexity', 'basics')}"]
            else:
                # Fallback if no plan returned
                subtopics = [f"{topic} - Introduction", f"{topic} - Core Concepts"]

            state.subtopics = subtopics
            state.current_subtopic = subtopics[0] if subtopics else topic

        except Exception as e:
            state.error = f"Planning failed: {str(e)}"
            # Fallback
            state.subtopics = [topic]
            state.current_subtopic = topic

        return state

    def _teach_subtopic(self, state: SessionState) -> SessionState:
        """Teach current subtopic using TeacherAgent"""
        topic = state.current_subtopic

        try:
            result = self.teacher.teach(topic=topic, message="")
            state.teaching_content = result.get("message", "")
        except Exception as e:
            state.error = f"Teaching failed: {str(e)}"

        return state

    def _generate_quiz(self, state: SessionState) -> SessionState:
        """Generate quiz for current subtopic"""
        topic = state.current_subtopic

        try:
            result = self.quiz.generate(topic=topic)
            state.quiz_questions = result.get("questions", [])
        except Exception as e:
            state.error = f"Quiz generation failed: {str(e)}"

        return state

    def _evaluate_subtopic(self, state: SessionState) -> SessionState:
        """Evaluate user's quiz responses"""
        questions = [q.get("question", "") for q in state.quiz_questions]
        responses = state.quiz_responses

        if not responses or not questions:
            state.error = "No responses to evaluate"
            return state

        try:
            result = self.evaluator.evaluate(
                topic=state.current_subtopic,
                questions=questions,
                responses=responses
            )
            state.evaluation_result = {
                "score": result.get("score"),
                "total_possible": result.get("total_possible"),
                "percentage": result.get("percentage"),
                "action": result.get("action"),
                "feedback": result.get("feedback"),
                "areas_to_review": result.get("areas_to_review")
            }
        except Exception as e:
            state.error = f"Evaluation failed: {str(e)}"

        return state

    def _check_progress(self, state: SessionState) -> str:
        """Check if more subtopics remain or session is complete"""
        if state.current_index < len(state.subtopics) - 1:
            # More subtopics - prepare next iteration
            state.current_index += 1
            state.current_subtopic = state.subtopics[state.current_index]
            # Clear previous subtopic's data
            state.teaching_content = ""
            state.quiz_questions = []
            state.quiz_responses = []
            return "teach"
        else:
            state.session_complete = True
            return "end"

    def start_session(self, topic: str) -> Dict[str, Any]:
        """Start a new study session - runs planner + teacher + quiz"""
        state = SessionState(topic=topic)

        graph = self.define_graph()
        compiled = graph.compile(checkpointer=self.checkpointer)
        config = {"configurable": {"thread_id": f"session-{topic}"}}

        # Run up to quiz node (don't wait for answers)
        result = compiled.invoke(state, config=config)
        result = SessionState(**result)

        if result.error:
            raise Exception(result.error)

        return {
            "topic": result.topic,
            "subtopics": result.subtopics,
            "current_subtopic": result.current_subtopic,
            "teaching_content": result.teaching_content,
            "quiz_questions": result.quiz_questions,
            "current_index": result.current_index
        }

    def submit_answers(self, topic: str, responses: List[str], config_id: str = None) -> Dict[str, Any]:
        """Submit quiz answers, get evaluation, move to next subtopic"""
        thread_id = config_id or f"session-{topic}"

        # Reconstruct state from checkpointer
        graph = self.define_graph()
        compiled = graph.compile(checkpointer=self.checkpointer)
        config = {"configurable": {"thread_id": thread_id}}

        # Get current state
        state = compiled.get_state(config=config)
        current_state = SessionState(**state.values)

        # Set responses and continue
        current_state.quiz_responses = responses

        # Continue from evaluate node
        result = compiled.invoke(current_state, config=config)
        result = SessionState(**result)

        if result.error:
            raise Exception(result.error)

        return {
            "evaluation": result.evaluation_result,
            "current_subtopic": result.current_subtopic,
            "current_index": result.current_index,
            "session_complete": result.session_complete,
            "next_teaching_content": result.teaching_content if not result.session_complete else None,
            "next_quiz_questions": result.quiz_questions if not result.session_complete else None
        }

    def run(self, topic: str) -> Dict[str, Any]:
        """Legacy method - just start session"""
        return self.start_session(topic)