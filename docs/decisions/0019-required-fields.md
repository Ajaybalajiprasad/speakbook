# 0019 Required fields are independent of positional order

Status: accepted | Date: 2026-11-28

Context: using every positional field as mandatory made the brief's chest/waist example ask for length before shoulder. The owner approved the proposed split with “yeah do it”.
Decision: Item.required_fields is an optional subset of fields. Omitted/null preserves legacy all-required behavior; [] requires none. Missing fields are asked in fields order, independent of subset order. The editor exposes a required toggle per field; fresh blouse demos require chest, waist and shoulder while retaining their positional order. Existing saved businesses are not silently changed.
Rejected: reordering the preset to control mandatory questions, which changes interpretation of spoken positional numbers; automatically migrating saved vendor requirements, which changes configured behavior without consent.
Consequences: named chest/waist values ask only shoulder in the configured demo. Optional values still parse and display. Older profiles keep their existing follow-ups until edited.
