"""
Quiz Agent - Generates mixed-format questions for assessment.
Uses LangGraph for question generation workflow.
"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

from .base import BaseAgent
from .. import utils


class QuizState(BaseModel):
    """State for Quiz Agent"""
    topic: str = ""
    teaching_content: str = ""
    chat_history: List[Dict[str, str]] = Field(default_factory=list)
    context: List[Dict[str, str]] = Field(default_factory=list)
    questions: List[Dict[str, Any]] = Field(default_factory=list)
    question_count: int = 5
    difficulty_distribution: Dict[str, int] = Field(
        default_factory=lambda: {"easy": 2, "medium": 2, "hard": 1}
    )
    error: Optional[str] = None


class QuizAgent(BaseAgent):
    """
    Quiz Agent - Generates mixed-format quiz questions.

    Nodes:
    - retrieve: Get relevant content for question generation
    - generate_questions: Create questions at different difficulty levels
    - validate: Ensure questions are well-formed
    - format_output: Finalize quiz format
    """

    def __init__(self):
        super().__init__("gemini-2.0-flash")

    def get_system_prompt(self) -> str:
        return """You are a Quiz Generator Agent. Your job is to create effective assessment questions.

Question Types:
1. MCQ (Multiple Choice): 4 options, one correct answer
2. Short Answer: Brief response, 1-2 sentences
3. Conceptual: Explain a concept or compare/contrast

Difficulty Progression:
- Easy: Recall, basic understanding
- Medium: Application, analysis
- Hard: Synthesis, evaluation, edge cases

Guidelines:
- Questions should test understanding, not just memorization
- Clear, unambiguous question language
- Plausible distractors for MCQs
- Include brief explanation for correct answer"""

    def define_graph(self) -> StateGraph:
        """Define the Quiz agent graph"""
        graph = StateGraph(QuizState)

        graph.add_node("retrieve", self._retrieve_content)
        graph.add_node("generate", self._generate_questions)
        graph.add_node("validate", self._validate_questions)
        graph.add_node("format", self._format_output)

        graph.set_entry_point("retrieve")
        graph.add_edge("retrieve", "generate")
        graph.add_edge("generate", "validate")
        graph.add_edge("validate", "format")
        graph.add_edge("format", END)

        return graph

    def _retrieve_content(self, state: QuizState) -> QuizState:
        """Retrieve content for quiz generation"""
        topic = state.topic

        try:
            rag_results = utils.moded_query(
                f"Key concepts and topics for {topic}",
                mode="5",
                user_id=None,
                topic_id=None
            )

            state.context = rag_results.get("context", [])[:5]

        except Exception as e:
            state.error = f"Retrieval failed: {str(e)}"

        return state

    def _generate_questions(self, state: QuizState) -> QuizState:
        """Generate quiz questions"""
        topic = state.topic
        context = state.context
        dist = state.difficulty_distribution

        # Build context string
        context_str = "\n\n".join([
            f"[{i+1}] {c.get('content', '')}"
            for i, c in enumerate(context)
        ])

        schema = {
            "type": "object",
            "properties": {
                "questions": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "question": {"type": "string"},
                            "type": {"type": "string", "enum": ["mcq", "short_answer", "conceptual"]},
                            "difficulty": {"type": "string", "enum": ["easy", "medium", "hard"]},
                            "answer": {"type": "string"},
                            "options": {"type": "array", "items": {"type": "string"}},
                            "explanation": {"type": "string"},
                            "color": {"type": "string", "enum": ["green", "yellow", "red"]}
                        },
                        "required": ["question", "type", "difficulty", "answer", "explanation"]
                    }
                }
            },
            "required": ["questions"]
        }

        prompt = f"""Generate a quiz on "{topic}".

Context:
{context_str}

Requirements:
- {dist.get('easy', 2)} easy questions (green)
- {dist.get('medium', 2)} medium questions (yellow)
- {dist.get('hard', 1)} hard questions (red)
- Mix of: MCQ, short_answer, conceptual types
- Progressive difficulty - start easier, end harder

For each question provide:
- question: The question text
- type: mcq, short_answer, or conceptual
- difficulty: easy, medium, or hard
- answer: The correct answer
- options: Array of 4 options (for MCQ only)
- explanation: Why this is the correct answer
- color: green (easy), yellow (medium), red (hard)"""

        messages = [
            {"role": "system", "content": self.get_system_prompt()},
            {"role": "user", "content": prompt}
        ]

        try:
            response = utils.generate_json(
                messages,
                schema=schema,
                temperature=0.4
            )

            state.questions = response.get("questions", [])

        except Exception as e:
            state.error = f"Generation failed: {str(e)}"

        return state

    def _validate_questions(self, state: QuizState) -> QuizState:
        """Validate generated questions"""
        questions = state.questions

        # Basic validation
        valid_questions = []
        for q in questions:
            # Check required fields
            if not q.get("question") or not q.get("answer"):
                continue

            # For MCQ, check options
            if q.get("type") == "mcq":
                if not q.get("options") or len(q.get("options", [])) < 2:
                    continue

            valid_questions.append(q)

        state.questions = valid_questions
        return state

    def _format_output(self, state: QuizState) -> QuizState:
        """Format questions for delivery"""
        # Add metadata
        for q in state.questions:
            if "color" not in q:
                color_map = {"easy": "green", "medium": "yellow", "hard": "red"}
                q["color"] = color_map.get(q.get("difficulty"), "green")

        return state

    def run(
        self,
        topic: str,
        teaching_content: str = "",
        chat_history: List[Dict[str, str]] = None,
        question_count: int = 5
    ) -> Dict[str, Any]:
        """Run the quiz agent"""
        state = QuizState(
            topic=topic,
            teaching_content=teaching_content,
            chat_history=chat_history or [],
            question_count=question_count
        )

        graph = self.define_graph()
        compiled = graph.compile(checkpointer=self.checkpointer)
        config = {"configurable": {"thread_id": "quiz-default"}}

        result = compiled.invoke(state, config=config)
        result = QuizState(**result)

        if result.error:
            raise Exception(result.error)

        return {
            "topic": topic,
            "questions": result.questions,
            "total_questions": len(result.questions),
            "difficulty_breakdown": self._count_by_difficulty(result.questions)
        }

    def _count_by_difficulty(self, questions: List[Dict]) -> Dict[str, int]:
        """Count questions by difficulty"""
        counts = {"easy": 0, "medium": 0, "hard": 0}
        for q in questions:
            diff = q.get("difficulty", "medium")
            if diff in counts:
                counts[diff] += 1
        return counts

    def generate(self, topic: str) -> Dict[str, Any]:
        """Quick quiz generation"""
        return self.run(topic=topic)