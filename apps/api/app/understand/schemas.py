"""Shared shapes from docs/api/endpoints/phase-1-api.md."""

import datetime as dt
import re
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, model_validator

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
    "calc",
    "unclear",
]
AnswerKind = Literal["unpaid_list", "people", "summary", "latest", "history", "total", "count"]

CustomerName = Annotated[str, StringConstraints(max_length=60)]


Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]

ID_WORDS = {"number", "no", "id", "vehicle"}


def is_id_field(name: str) -> bool:
    """A field that takes an id token (a plate), never a bare number: vehicle_number, bill_no."""
    return bool(ID_WORDS & set(re.split(r"[\s_]+", name.lower())))


class Item(BaseModel):
    name: Short
    aliases: list[Short] = Field(default_factory=list, max_length=10)
    price: int | None = None
    unit: Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)] | None = None
    fields: list[Short] = Field(default_factory=list, max_length=12)
    required_fields: list[Short] | None = Field(default=None, max_length=12)
    field_aliases: dict[Short, Short] = Field(default_factory=dict, max_length=40)

    @model_validator(mode="after")
    def _aliases_name_fields(self) -> "Item":
        if self.unit is not None and not self.unit:
            self.unit = None
        if self.required_fields is not None:
            for target in self.required_fields:
                if target not in self.fields:
                    raise ValueError("required_fields must be a subset of fields")
        for alias, target in self.field_aliases.items():
            if target not in self.fields:
                raise ValueError(f"field_aliases[{alias!r}] must be one of fields")
        return self


class Business(BaseModel):
    name: Annotated[str, StringConstraints(max_length=80)] = ""
    trade: Annotated[str, StringConstraints(max_length=60)] = ""
    default_item: str | None = None
    items: list[Item] = Field(default_factory=list, max_length=50)

    @model_validator(mode="after")
    def _unique_default(self) -> "Business":
        names = [i.name.lower() for i in self.items]
        if len(set(names)) != len(names):
            raise ValueError("item names must be unique")
        if self.default_item is not None and self.default_item.lower() not in names:
            raise ValueError("default_item must be one of the item names")
        return self

    def item(self, name: str | None) -> Item | None:
        if name is None:
            return None
        low = name.lower()
        return next((i for i in self.items if i.name.lower() == low), None)

    @property
    def prices(self) -> list[int]:
        return [i.price for i in self.items if i.price is not None]


class Context(BaseModel):
    today: dt.date
    customers: list[CustomerName] = Field(max_length=200)
    business: Business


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
    kind: Literal["sale", "payment"] | None = None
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
    unit: Annotated[str, StringConstraints(max_length=20)] | None = None
    amount: int | None = None
    paid: bool = False
    date: dt.date | None = None
    due_date: dt.date | None = None
    notes: str | None = None
    extra: dict[str, ExtraValue] = Field(default_factory=dict)
    unknown_terms: list[str] = Field(default_factory=list)
    choice_index: int | None = None
    filter: Filter | None = None
    # Only for calc: digits and + - * / ( ) . (the web evaluates it).
    expression: (
        Annotated[str, StringConstraints(max_length=80, pattern=r"^[0-9+\-*/(). ]+$")] | None
    ) = None
    confidence: float = Field(default=0.0, ge=0, le=1)


class UnderstandData(BaseModel):
    source: Literal["ai", "rules"]
    used_text: str
    result: ParsedResult


class TranscribeData(BaseModel):
    transcript: str
    source: Literal["ai"] = "ai"
    result: ParsedResult
