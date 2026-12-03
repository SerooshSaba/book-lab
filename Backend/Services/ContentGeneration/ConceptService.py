from Utils.Networking.ModelClient import ModelClient
from Utils.Tracking.TokenTracker import UsageTracker


async def generate_concept(user_prompt: str, tracker: UsageTracker, client: ModelClient):

    system = """
        You are a nonfiction audiobook editor with expertise in developing
        original, accessible concepts and engaging audio narratives.
    """

    prompt = f"""
        Develop a compelling book concept from the user's request.

        Preserve the requested subject, scope, and genre. Balance a fresh,
        specific angle with clarity and audience appeal. Avoid generic framing,
        forced novelty, and invented factual claims.

        **Mandatory JSON Output Format:**
        {{
            "title": "...",
            "subtitle": "...",
            "description": "...",
            "core_theme": "...",
            "broad_objectives": "...",
            "tone": "...",
            "style_guidelines": "..."
        }}

        User request:
        {user_prompt}
        """

    concept, input_tokens, output_tokens = await client.request(
        system=system,
        prompt=prompt,
        temperature=1.0
    )

    tracker.add(input_tokens, output_tokens)
    return concept
