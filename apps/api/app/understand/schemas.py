"""Shared shapes from docs/api/endpoints/phase-1-api.md."""

import datetime as dt
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

Language = Literal["ta", "te", "kn", "ml", "bn", "mr", "gu", "en"]
Screen = Literal["home", "ask"]
Intent = Literal[
    "entry",
    "payment",
    "question",
    "correction",
    "undo",
    "bills",
    "yes",
    "no",
    "choice",
    "unclear",
]
AnswerKind = Literal["unpaid_list", "latest", "history", "total", "count"]

CustomerName = Annotated[str, StringConstraints(max_length=60)]


class Context(BaseModel):
    today: dt.date
    trade: str
    customers: list[CustomerName] = Field(max_length=200)
    items: dict[str, int] = Field(max_length=50)


class FieldAwaiting(BaseModel):
    kind: Literal["field"]
    field: Annotated[str, StringConstraints(min_length=1, max_length=40)]


class YesNoAwaiting(BaseModel):
    kind: Literal["yes_no"]


class ChoiceAwaiting(BaseModel):
    kind: Literal["choice"]
    options: list[Annotated[str, StringConstraints(max_length=80)]] = Field(
        min_length=2, max_length=5
    )


class NumberAwaiting(BaseModel):
    kind: Literal["number"]


Awaiting = Annotated[
    FieldAwaiting | YesNoAwaiting | ChoiceAwaiting | NumberAwaiting,
    Field(discriminator="kind"),
]


class ParseMeta(BaseModel):
    """The /understand request without `text` (also the /transcribe `meta` part)."""

    language: Language
    screen: Screen = "home"
    awaiting: Awaiting | None = None
    context: Context


SpokenText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class Alternative(BaseModel):
    text: SpokenText
    confidence: float = Field(default=0.0, ge=0, le=1)


class UnderstandRequest(ParseMeta):
    text: SpokenText
    alternatives: list[Alternative] | None = Field(default=None, min_length=1, max_length=5)


ExtraValue = float | int | str


class Filter(BaseModel):
    target: Literal["balances", "entries"] = "entries"
    customer: str | None = None
    item: str | None = None
    extra: dict[str, ExtraValue] = Field(default_factory=dict)
    date_from: dt.date | None = None
    date_to: dt.date | None = None
    unpaid_only: bool = False
    sort: Literal["amount_desc", "date_desc"] | None = None
    limit: int | None = None
    answer: AnswerKind = "count"


class ParsedResult(BaseModel):
    intent: Intent
    customer: str | None = None
    item: str | None = None
    quantity: float | int | None = None
    unit: Literal["L", "kg", "cup", "pc"] | None = None
    amount: int | None = None
    paid: bool = False
    date: dt.date | None = None
    due_date: dt.date | None = None
    notes: str | None = None
    extra: dict[str, ExtraValue] = Field(default_factory=dict)
    choice_index: int | None = None
    filter: Filter | None = None
    confidence: float = Field(default=0.0, ge=0, le=1)


class UnderstandData(BaseModel):
    source: Literal["ai", "rules"]
    used_text: str
    result: ParsedResult


class TranscribeData(BaseModel):
    transcript: str
    source: Literal["ai"] = "ai"
    result: ParsedResult
