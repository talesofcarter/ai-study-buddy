from slowapi import Limiter
from slowapi.util import get_remote_address

# In-memory counters: fine for one instance. Use a Redis storage_uri if you scale out.
limiter = Limiter(key_func=get_remote_address)
