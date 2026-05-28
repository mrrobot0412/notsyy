"""
Evaluator Agent - Scores quiz responses and decides next action.
Uses LangGraph for evaluation workflow.
"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

from .base import BaseAgent
from .. import utils


class EvaluationResult(BaseModel):
    """Individual question evaluation"""
    question: str
    user_answer: str
    correct_answer: str
    is_correct: bool
    score: float
    feedback: str
    areas_to_improve: List[str] = Field(default_factory=list)


class EvaluatorState(BaseModel):
    """State for Evaluator Agent"""
    topic: str = ""
    questions: List[Dict[str, Any]] = Field(default_factory=list)
    responses: List[Dict[str, Any]] = Field(default_factory=list)
    evaluations: List[EvaluationResult] = Field(default_factory=list)
    total_score: float = 0
    total_possible: float = 0
    percentage: float = 0
    action: str = ""  # reteach, next_topic, end_session
    feedback: str = ""
    areas_to_review: List[str] = Field(default_factory=list)
    pass_threshold: float = 0.7
    error: Optional[str] = None


class EvaluatorAgent(BaseAgent):
    """
    Evaluator Agent - Scores quiz responses and determines next action.

    Nodes:
    - analyze_responses: Analyze each response against the question
    - score_quiz: Calculate total score and percentage
    - determine_action: Decide next step (reteach/next/end)
    - generate_feedback: Create detailed feedback
    """

    def __init__(self, pass_threshold: float = 0.7):
        super().__init__("gemini-2.0-flash")
        self.pass_threshold = pass_threshold

    def get_system_prompt(self) -> str:
        return """You are an Evaluator Agent. Your job is to fairly assess student responses and provide constructive feedback.

Evaluation Criteria:
1. Accuracy - Is the answer correct?
2. Completeness - Did the student cover all aspects?
3. Understanding - Does it show genuine comprehension?
4. Clarity - Is the explanation clear?

Feedback Style:
- Be specific about what was correct/incorrect
- Provide constructive suggestions for improvement
- Acknowledge partial understanding
- Suggest specific areas to review"""

    def define_graph(self) -> StateGraph:
        """Define the Evaluator agent graph"""
        graph = StateGraph(EvaluatorState)

        graph.add_node("analyze", self._analyze_responses)
        graph.add_node("score", self._score_quiz)
        graph.add_node("decide", self._determine_action)
        graph.add_node("feedback", self._generate_feedback)

        graph.set_entry_point("analyze")
        graph.add_edge("analyze", "score")
        graph.add_edge("score", "decide")
        graph.add_edge("decide", "feedback")
        graph.add_edge("feedback", END)

        return graph

    def _analyze_responses(self, state: EvaluatorState) -> EvaluatorState:
        """Analyze each response individually"""
        questions = state.questions
        responses = state.responses

        if not questions or not responses:
            state.error = "Missing questions or responses"
            return state

        schema = {
            "type": "object",
            "properties": {
                "evaluations": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "is_correct": {"type": "boolean"},
                            "score": {"type": "number"},
                            "feedback": {"type": "string"},
                            "areas_to_improve": {"type": "array", "items": {"type": "string"}}
                        },
                        "required": ["is_correct", "score", "feedback"]
                    }
                }
            },
            "required": ["evaluations"]
        }

        # Build evaluation prompt
        q_and_a = []
        for i, (q, r) in enumerate(zip(questions[:len(responses)], responses)):
            q_and_a.append({
                "question": q.get("question", ""),
                "correct_answer": q.get("answer", ""),
                "user_answer": r.get("answer", "")
            })

        prompt = f"""Evaluate these responses for the topic: {state.topic}

{self._format_qa(q_and_a)}

For each response, determine:
- is_correct: boolean
- score: 0-1 scale based on accuracy and completeness
- feedback: specific feedback on the response
- areas_to_improve: list of topics to review"""

        messages = [
            {"role": "system", "content": self.get_system_prompt()},
            {"role": "user", "content": prompt}
        ]

        try:
            response = utils.generate_json(
                messages,
                schema=schema,
                temperature=0.2
            )

            evaluations = response.get("evaluations", [])

            # Create EvaluationResult objects
            state.evaluations = [
                EvaluationResult(
                    question=q.get("question", ""),
                    user_answer=r.get("answer", ""),
                    correct_answer=q.get("answer", ""),
                    is_correct=e.get("is_correct", False),
                    score=e.get("score", 0),
                    feedback=e.get("feedback", ""),
                    areas_to_improve=e.get("areas_to_improve", [])
                )
                for q, r, e in zip(questions[:len(responses)], responses, evaluations)
            ]

        except Exception as e:
            state.error = f"Analysis failed: {str(e)}"

        return state

    def _format_qa(self, q_and_a: List[Dict]) -> str:
        """Format Q&A for prompt"""
        lines = []
        for i, item in enumerate(q_and_a, 1):
            lines.append(f"Q{i}: {item['question']}")
            lines.append(f"   Correct: {item['correct_answer']}")
            lines.append(f"   Student: {item['user_answer']}")
            lines.append("")
        return "\n".join(lines)

    def _score_quiz(self, state: EvaluatorState) -> EvaluatorState:
        """Calculate total score"""
        evaluations = state.evaluations

        if not evaluations:
            return state

        total_score = sum(e.score for e in evaluations)
        total_possible = len(evaluations)

        state.total_score = total_score
        state.total_possible = total_possible
        state.percentage = total_score / total_possible if total_possible > 0 else 0

        return state

    def _determine_action(self, state: EvaluatorState) -> EvaluatorState:
        """Determine next action based on score"""
        percentage = state.percentage
        threshold = self.pass_threshold

        if percentage >= threshold:
            # Passed - can move to next topic
            state.action = "next_topic"
        elif percentage >= threshold * 0.5:
            # Close - suggest reteach but allow skip
            state.action = "reteach"
        else:
            # Failed - must reteach
            state.action = "reteach"

        return state

    def _generate_feedback(self, state: EvaluatorState) -> EvaluatorState:
        """Generate overall feedback"""
        percentage = state.percentage
        evaluations = state.evaluations

        # Collect areas to review
        areas = []
        for e in evaluations:
            if not e.is_correct or e.score < 0.7:
                areas.extend(e.areas_to_improve)

        state.areas_to_review = list(set(areas))[:5]  # Top 5 unique areas

        # Generate summary feedback
        if percentage >= 0.9:
            feedback = "Excellent work! You have a strong understanding of this topic."
        elif percentage >= 0.7:
            feedback = "Good job! You have a solid grasp of the material."
        elif percentage >= 0.5:
            feedback = "You're making progress. Review the areas identified to improve."
        else:
            feedback = "Let's review this topic again to build a stronger foundation."

        state.feedback = feedback
        return state

    def run(
        self,
        topic: str,
        questions: List[Dict[str, Any]],
        responses: List[Dict[str, Any]],
        pass_threshold: float = None
    ) -> Dict[str, Any]:
        """Run the evaluator agent"""
        if pass_threshold:
            self.pass_threshold = pass_threshold

        state = EvaluatorState(
            topic=topic,
            questions=questions,
            responses=responses
        )

        graph = self.define_graph()
        compiled = graph.compile(checkpointer=self.checkpointer)
        config = {"configurable": {"thread_id": "evaluator-default"}}

        result = compiled.invoke(state, config=config)
        result = EvaluatorState(**result)

        if result.error:
            raise Exception(result.error)

        return {
            "score": result.total_score,
            "total_possible": result.total_possible,
            "percentage": result.percentage,
            "action": result.action,
            "feedback": result.feedback,
            "areas_to_review": result.areas_to_review,
            "detailed_evaluations": [
                {
                    "question": e.question,
                    "user_answer": e.user_answer,
                    "is_correct": e.is_correct,
                    "score": e.score,
                    "feedback": e.feedback
                }
                for e in result.evaluations
            ]
        }

    def evaluate(
        self,
        topic: str,
        questions: List[Dict],
        responses: List[Dict]
    ) -> Dict[str, Any]:
        """Quick evaluation method"""
        return self.run(topic=topic, questions=questions, responses=responses)