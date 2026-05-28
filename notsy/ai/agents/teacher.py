"""
Teacher Agent - Provides adaptive teaching using RAG.
Uses LangGraph for state management and tool calling.
"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

from .base import BaseAgent
from .. import utils


class TeacherState(BaseModel):
    """State for Teacher Agent"""
    topic: str = ""
    user_query: str = ""
    chat_history: List[Dict[str, str]] = Field(default_factory=list)
    context: List[Dict[str, str]] = Field(default_factory=list)
    teaching_content: str = ""
    depth_level: str = "medium"  # easy, medium, hard
    user_feedback: Optional[str] = None
    sources: List[str] = Field(default_factory=list)
    error: Optional[str] = None


class TeacherAgent(BaseAgent):
    """
    Teacher Agent - Provides adaptive teaching with RAG retrieval.

    Nodes:
    - retrieve: Fetch relevant content from knowledge base
    - synthesize: Create teaching content based on topic and depth
    - adapt_depth: Adjust explanation depth based on user feedback
    - deliver: Finalize and deliver the teaching content
    """

    def __init__(self):
        super().__init__("gemini-2.0-flash")

    def get_system_prompt(self) -> str:
        return """You are a Teacher Agent. Your role is to provide clear, adaptive teaching to students.

Teaching Approach:
1. Start with the big picture, then dive into details
2. Use analogies and real-world examples
3. Check understanding before moving on
4. Adapt to user's feedback - simplify or go deeper as needed
5. Reference the source material when available

Depth Levels:
- Easy: Basic concepts, simple explanations, minimal jargon
- Medium: Balanced explanation, some examples, moderate detail
- Hard: Advanced concepts, edge cases, detailed technical content

Always acknowledge when you're unsure and use retrieved context."""

    def define_graph(self) -> StateGraph:
        """Define the Teacher agent graph"""
        graph = StateGraph(TeacherState)

        # Add nodes
        graph.add_node("retrieve", self._retrieve_content)
        graph.add_node("synthesize", self._synthesize_teaching)
        graph.add_node("adapt", self._adapt_depth)
        graph.add_node("deliver", self._deliver_content)

        # Define edges with conditional routing
        graph.set_entry_point("retrieve")
        graph.add_edge("retrieve", "synthesize")
        graph.add_edge("synthesize", "adapt")
        graph.add_edge("adapt", "deliver")
        graph.add_edge("deliver", END)

        return graph

    def _retrieve_content(self, state: TeacherState) -> TeacherState:
        """Retrieve relevant content from RAG"""
        topic = state.topic
        query = state.user_query or f"Explain {topic} comprehensively"

        try:
            # Use existing RAG function
            rag_results = utils.moded_query(
                query,
                mode="5",  # Master This mode
                user_id=None,
                topic_id=None
            )

            state.context = rag_results.get("context", [])
            state.sources = rag_results.get("sources", [])

        except Exception as e:
            state.error = f"Retrieval failed: {str(e)}"

        return state

    def _synthesize_teaching(self, state: TeacherState) -> TeacherState:
        """Synthesize teaching content from retrieved context"""
        topic = state.topic
        query = state.user_query or f"Teach me about {topic}"
        depth = state.depth_level
        context = state.context

        # Build context messages
        context_msgs = []
        for i, ctx in enumerate(context[:5]):  # Limit to top 5
            context_msgs.append({
                "role": "system",
                "content": f"[Context {i+1}]: {ctx.get('content', '')}"
            })

        depth_instruction = {
            "easy": "Explain in simple terms, use analogies, avoid technical jargon.",
            "medium": "Provide balanced explanation with examples.",
            "hard": "Provide detailed, technical explanation with edge cases."
        }

        prompt = f"""Teaching request: {query}
Topic: {topic}
Depth level: {depth}

{depth_instruction.get(depth, '')}

Using the provided context, create a clear teaching response. Include:
1. Brief overview
2. Key concepts
3. Example or analogy
4. Common misconceptions to avoid"""

        messages = [
            {"role": "system", "content": self.get_system_prompt()},
            *context_msgs,
            {"role": "user", "content": prompt}
        ]

        try:
            response = utils.get_response(messages)
            state.teaching_content = response.output_text
        except Exception as e:
            state.error = f"Synthesis failed: {str(e)}"

        return state

    def _adapt_depth(self, state: TeacherState) -> TeacherState:
        """Adapt teaching depth based on user feedback"""
        feedback = state.user_feedback

        if not feedback:
            return state

        # Simple sentiment-based adaptation
        feedback_lower = feedback.lower()

        if any(word in feedback_lower for word in ["too complex", "hard", "confused", "simplify"]):
            # Try easier level
            if state.depth_level == "hard":
                state.depth_level = "medium"
            elif state.depth_level == "medium":
                state.depth_level = "easy"

        elif any(word in feedback_lower for word in ["too simple", "basic", "more detail", "deeper"]):
            # Try harder level
            if state.depth_level == "easy":
                state.depth_level = "medium"
            elif state.depth_level == "medium":
                state.depth_level = "hard"

        return state

    def _deliver_content(self, state: TeacherState) -> TeacherState:
        """Finalize delivery - add sources and format"""
        content = state.teaching_content

        # Add sources if available
        if state.sources:
            content += "\n\n**Sources:**\n"
            for src in state.sources[:3]:
                content += f"- {src}\n"

        state.teaching_content = content
        return state

    def run(
        self,
        topic: str,
        user_query: str = "",
        chat_history: List[Dict[str, str]] = None,
        depth_level: str = "medium",
        user_feedback: str = None
    ) -> Dict[str, Any]:
        """Run the teacher agent"""
        state = TeacherState(
            topic=topic,
            user_query=user_query,
            chat_history=chat_history or [],
            depth_level=depth_level,
            user_feedback=user_feedback
        )

        graph = self.define_graph()
        compiled = graph.compile(checkpointer=self.checkpointer)
        config = {"configurable": {"thread_id": "teacher-default"}}

        result = compiled.invoke(state, config=config)
        result = TeacherState(**result)

        if result.error:
            raise Exception(result.error)

        return {
            "message": result.teaching_content,
            "sources": result.sources,
            "depth_level": result.depth_level,
            "context_used": len(result.context)
        }

    def teach(self, topic: str, message: str = None) -> Dict[str, Any]:
        """Quick teach method for simple teaching"""
        return self.run(
            topic=topic,
            user_query=message or f"Teach me about {topic}"
        )