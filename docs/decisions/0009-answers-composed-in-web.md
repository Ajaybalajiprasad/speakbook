# 0009 Ask answers are composed in the web from templates

Status: accepted (owner, 2026-11-28) | Date: 2026-11-28

Context: the brief has the LLM turn a question into a filter and then write the answer from the matching results: two round trips, and the second can invent data. The latency target is about 3 s.
Decision: `/understand` returns a structured filter with an `answer` kind (unpaid list, latest, history, total, count). The web runs the filter on IndexedDB and fills a per-language sentence template from the results. One API call per spoken turn, with or without a key.
Rejected: a second `/answer` call to Gemini with the results (extra 1-2 s, can phrase facts that are not in the results, and the no-key path would still need templates).
Consequences: answer wording is fixed per kind; a question that maps to no known kind gets the generic count or "No records found for that."
