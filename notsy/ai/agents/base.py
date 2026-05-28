"""
Base Agent class for all LangGraph agents in the AI service.
Provides common functionality and state management.
"""
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver
from pydantic import BaseModel, Field


class AgentState(BaseModel):
    """Base state for all agents"""
    messages: List[Dict[str, str]] = Field(default_factory=list)
    context: Dict[str, Any] = Field(default_factory=dict)
    result: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    step: str = "initialized"


class BaseAgent(ABC):
    """
    Base class for all LangGraph agents.
    Provides common LLM interaction and graph management.
    """

    def __init__(self, model_name: str = "gemini-2.0-flash"):
        self.model_name = model_name
        self.graph = None
        self.checkpointer = MemorySaver()

    @abstractmethod
    def define_graph(self) -> StateGraph:
        """Define the LangGraph state machine for this agent"""
        pass

    @abstractmethod
    def get_system_prompt(self) -> str:
        """Return the system prompt for this agent"""
        pass

    def invoke(self, input_state: Dict[str, Any]) -> Dict[str, Any]:
        """Run the agent with given input state"""
        if self.graph is None:
            self.graph = self.define_graph()

        # Compile with checkpointer for persistence
        compiled = self.graph.compile(checkpointer=self.checkpointer)

        # Run the graph with config containing thread_id for checkpointer
        config = {"configurable": {"thread_id": "default"}}
        result = compiled.invoke(input_state, config=config)
        return result

    def stream(self, input_state: Dict[str, Any]):
        """Stream results from the agent"""
        if self.graph is None:
            self.graph = self.define_graph()

        compiled = self.graph.compile(checkpointer=self.checkpointer)

        for event in compiled.stream(input_state):
            yield event

    def format_messages(self, messages: List[Dict[str, str]]) -> List[Dict[str, str]]:
        """Format messages for the LLM"""
        return messages