import math


def normalize_section_percentages(book: list[dict]) -> list[dict]:
    sections = [
        section
        for chapter in book
        for section in chapter['sections']
    ]
    total_percentage = sum(section['percentage'] for section in sections)

    if total_percentage <= 0:
        raise ValueError("Section percentages must have a positive total")

    if not math.isclose(total_percentage, 1.0, abs_tol=1e-9):
        normalization_factor = 1 / total_percentage
        for section in sections:
            section['percentage'] *= normalization_factor

    return book
