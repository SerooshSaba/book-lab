class UsageTracker:

    def __init__(self, input_tokens: int, output_tokens: int) -> None:
        self.input_tokens = 0
        self.output_tokens = 0
        if input_tokens and output_tokens:
            self.input_tokens = input_tokens
            self.output_tokens = output_tokens

    def add(self, input_tokens: int, output_tokens: int):
        self.input_tokens += input_tokens
        self.output_tokens += output_tokens

    def get_input_tokens(self) -> int:
        return self.input_tokens

    def get_output_tokens(self) -> int:
        return self.output_tokens
