from Utils.Networking.ModelClient import ModelClient, object_schema
from Utils.Tracking.TokenTracker import UsageTracker


SECTION_SCHEMA = object_schema(
    section_title={"type": "string"},
    synopsis={"type": "string"},
    percentage={"type": "number", "minimum": 0, "maximum": 1},
)
CHAPTER_SCHEMA = object_schema(
    chapter_title={"type": "string"},
    chapter_brief={"type": "string"},
    sections={"type": "array", "minItems": 1, "items": SECTION_SCHEMA},
)
OUTLINE_SCHEMA = object_schema(chapters={"type": "array", "minItems": 1, "items": CHAPTER_SCHEMA})


async def write_outline(user_prompt: str, metadata: dict, minutes: int, tracker: UsageTracker, client: ModelClient):

    if not user_prompt or not metadata or not client or not minutes:
        raise ValueError("Not all arguments provided in write_outline")

    system, user = build_outline_prompts(user_prompt, metadata, minutes)
    book, input_tokens, output_tokens = await client.request(system=system, prompt=user, name="book_outline", schema=OUTLINE_SCHEMA)
    tracker.add(input_tokens, output_tokens)
    return book['chapters']


def get_outline(book: list[dict]):
    """
        Returns an outline of the book
    """
    outline_compact = ""
    for chapter in book:
        outline_compact += f"Chapter: {chapter['chapter_title']}\n"
        outline_compact += "Sections:\n"
        for section in chapter['sections']:
            outline_compact += f" - {section['section_title']}\n"
    return outline_compact


def build_outline_prompts(user_prompt: str, metadata: dict, minutes: int) -> tuple[str, str]:

    title            = metadata['title']
    subtitle         = metadata['subtitle']
    description      = metadata['description']
    core_theme       = metadata['core_theme']
    broad_objectives = metadata['broad_objectives']
    tone             = metadata['tone']
    style_guidelines = metadata['style_guidelines']

    outline_size_guides = {
        3: "Create 1 chapter with 2 sections.",
        10: "Create 2 chapters. Each chapter should have 2 sections.",
        20: "Create 3 chapters. Each chapter should have 2-3 sections.",
        40: "Create 4 chapters. Each chapter should have 3-4 sections."
    }

    size_guide = outline_size_guides.get(minutes, "Create 2-3 chapters. Each chapter should have 2-3 sections.")

    introduction_guide = (
        "The first section introduces the topic while immediately delivering substantive content."
        if minutes < 20
        else "The first chapter introduces the topic and establishes its foundations. "
             "Its sections must deliver substantive content, not merely preview later chapters."
    )

    system = "You are an author that generates well-structured outlines for books"

    user = f"""
            Act like you're an author, and you're tasked with generating the outline for the following book:

            Original user request:
            {user_prompt}

            Book concept:
            title: {title}
            subtitle: {subtitle}
            description: {description}
            core theme: {core_theme}
            broad objectives: {broad_objectives}
            tone: {tone}
            style guidelines: {style_guidelines}
            target duration: approximately {minutes} minutes

            Create an outline that fulfills the original user request. Use the book concept to develop that request.
            If the concept conflicts with the user's explicit requirements, prioritize those requirements.
            Carry the requested focus and constraints into the relevant chapter briefs and section synopses.

            Consider these requirements:
            1. {size_guide}

            2. Each section should contribute a percentage of the book's overall length, and the sum of all percentages should be 1.0.

            3. For each chapter, write a detailed chapter brief defining its purpose, intended reader takeaway, scope and boundaries, how its sections form a coherent
               progression, how it advances the book's overall argument or narrative, and how it connects with the preceding and following chapters. The chapter brief
               should guide all sections without duplicating their individual synopses.

            4. For each section, write a very detailed synopsis, covering its contents comprehensively. This will be a guide for the future author to write the specific section.

            5. {introduction_guide}

            6. The final section must provide a clear and satisfying close to the book by reinforcing the central takeaway, resolving the main argument or narrative,
               and leaving the reader with a meaningful final perspective. Avoid simply ending on the last subtopic or introducing major new ideas.

            Notes:
            - Do not write and start with 'Chapter' or 'Section' in the chapter and section titles.

            Provide the answer in the following example JSON format:
            {{
                "chapters": [
                    {{
                        "chapter_title": String: TITLE OF CHAPTER,
                        "chapter_brief": String: A DETAILED BRIEF FOR THE CHAPTER,
                        "sections": [
                            {{
                                "section_title": String: TITLE OF SECTION,
                                "synopsis": String: A DETAILED SYNOPSIS OF THE SECTION,
                                "percentage": Float: between 0 - 1
                            }},
                            ...
                        ]
                    }},
                    .
                    .
                    .
                ]
            }}
        """
    return system, user
