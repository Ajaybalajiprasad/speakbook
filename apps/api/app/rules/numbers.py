"""Number words -> digits. "muppathi aaru" -> 36, "நூற்றி எண்பது" -> 180, "rendu nooru" -> 200."""


def parse_digits(token: str) -> float | None:
    """Digit tokens in any script (int() and float() accept Unicode decimals)."""
    try:
        return float(token)
    except ValueError:
        return None


def combine(values: list[float]) -> list[float]:
    """Merge a run of number values into numbers. A smaller value after a larger one adds
    (30 + 6, 100 + 80); 100/1000 after a small value multiplies (2 x 100). Anything else
    starts a new number ("rendu moonu" stays 2, 3)."""
    out: list[float] = []
    total = 0.0
    current = 0.0
    last = 0.0
    started = False

    def flush() -> None:
        nonlocal total, current, last, started
        if started:
            out.append(total + current)
        total = current = last = 0.0
        started = False

    for v in values:
        if not started:
            if v >= 1000:
                total = v
            else:
                current = v
            last = v
            started = True
            continue
        if v == 1000 and 0 < current < 1000:
            total += current * 1000
            current = 0
        elif v == 100 and 0 < current < 10:
            current *= 100
        elif v < 1 and last >= 1 and v not in (0,):
            current += v  # "onnu arai" = 1.5
        elif v < last and (v < 10 or (v < 100 and last >= 100) or last >= 1000):
            current += v
        else:
            flush()
            current = v
            last = v
            started = True
            continue
        last = v
    flush()
    return out


def tidy(value: float) -> float | int:
    return int(value) if float(value).is_integer() else round(value, 3)
