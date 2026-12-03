from Utils.Networking.ModelClient import ModelClient, object_schema
from Utils.Tracking.TokenTracker import UsageTracker


PARAGRAPHS_SCHEMA = object_schema(paragraphs={"type": "array", "minItems": 1, "items": {"type": "string"}})

def build_section_writer_prompt(
        metadata: dict,
        outline_compact: str,
        current_chapter_brief: str,
        previous_synopsis: str,
        previous_section_contents: str,
        section_title: str,
        current_section_synopsis: str,
        word_budget: int
) -> tuple[str, str]:

    title            = metadata['title']
    subtitle         = metadata['subtitle']
    description      = metadata['description']
    tone             = metadata['tone']
    style_guidelines = metadata['style_guidelines']

    system = "You are a skilled author that writes high quality books."

    user = f"""
        # You are writing for the following book:

        title: {title}
        subtitle: {subtitle}
        description: {description}
        tone: {tone}
        style guidelines: {style_guidelines}

        # The outline is - - - :
        {outline_compact}
        # - - - - - - - - - - -

        # Current chapter brief:
        "{current_chapter_brief}"

        # Previous sections combined synopsis:
        "{previous_synopsis}".

        # Previous section content:
        "{previous_section_contents}".

        # Current section synopsis:
        "{current_section_synopsis}"

        # Your task:
        - Write content specifically for the current section titled "{section_title}".
        - Do not include chapter or section titles in the text.
        - The current section synopsis is the source of truth for this section.
          Cover it directly and do not replace it with generic background.
        - Aim for approximately {word_budget} words, this is very important!

        - Optionally append the exact tag [pause:long] immediately after sentence-ending punctuation when a deliberately longer pause improves the dramatic, emotional, or rhetorical effect.
        - Use [pause:long] sparingly. Do not add it to ordinary sentences.
        - Always put it AFTER a sentence.
        - Correct usage example: "This changes everything.[pause:long]"

        Provide the answer in the following JSON format:
        {{
            "paragraphs": [paragraph 1, paragraph 2, ...]
        }}
    """
    return system, user


async def write_section(
        metadata,
        outline_compact,
        book,
        current_chapter_brief,
        section_title,
        current_section_synopsis,
        word_budget,
        tracker: UsageTracker,
        client: ModelClient
):

    system, user = build_section_writer_prompt(
        metadata=metadata,
        outline_compact=outline_compact,
        current_chapter_brief=current_chapter_brief,
        previous_synopsis=get_previous_synopsis(book, section_title),
        previous_section_contents=get_previous_section_contents(book, section_title),
        section_title=section_title,
        current_section_synopsis=current_section_synopsis,
        word_budget=word_budget
    )

    response, input_tokens, output_tokens = await client.request(
        system=system,
        prompt=user,
        name="section_paragraphs",
        schema=PARAGRAPHS_SCHEMA,
    )

    tracker.add(input_tokens, output_tokens)

    return response['paragraphs']


def get_previous_synopsis(book_dict: list[dict], up_to_section: str):

    """
        Returns a list of bulletspoints up to a spesific section
    """

    points = ""
    breakout = False

    for chapter in book_dict:
        if breakout:
            break

        points += 'Chapter: ' + chapter['chapter_title'] + '\n'
        for section in chapter['sections']:
            if section['section_title'] == up_to_section:
                breakout = True
                break

            points += 'Section: ' + section['section_title'] + '\n'
            points += section['synopsis'] + '\n'

    if len(points.split('\n')) == 2:
        return ''
    return points


def get_previous_section_contents(book_dict: list[dict], up_to_section: str):
    previous_section = None

    for chapter in book_dict:
        for section in chapter['sections']:

            # TODO Section titles are not unique identifies
            # TODO Fix "Previous content is not reliably bounded"

            if section['section_title'] == up_to_section:

                if not previous_section:
                    return ''

                paragraphs = previous_section.get('paragraphs', [])
                midpoint = len(paragraphs) // 2
                return '\n\n'.join(paragraphs[midpoint:])

            previous_section = section

    return ''
