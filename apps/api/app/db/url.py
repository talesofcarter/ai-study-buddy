from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


def to_async_url(url: str) -> tuple[str, dict]:
    """Turn a Neon/libpq URL into an asyncpg URL plus connect_args.

    Neon hands out `postgresql://...?sslmode=require&channel_binding=require`.
    asyncpg understands neither query parameter, so they become `ssl=True`.
    """
    parts = urlsplit(url)
    scheme = parts.scheme.split("+")[0]
    if scheme == "postgres":
        scheme = "postgresql"
    query = dict(parse_qsl(parts.query))
    sslmode = query.pop("sslmode", None)
    query.pop("channel_binding", None)
    connect_args = {"ssl": True} if sslmode not in (None, "disable") else {}
    cleaned = urlunsplit((f"{scheme}+asyncpg", parts.netloc, parts.path, urlencode(query), ""))
    return cleaned, connect_args
