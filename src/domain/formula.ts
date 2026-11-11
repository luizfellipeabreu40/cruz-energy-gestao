type Token =
  | { type: "num"; value: number }
  | { type: "id"; value: string }
  | { type: "op"; value: "+" | "-" | "*" | "/" }
  | { type: "lp" }
  | { type: "rp" }
  | { type: "comma" };

const FUNCS = new Set(["min", "max", "round", "abs"]);

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const char = input[i];
    if (char === " " || char === "\n" || char === "\t") {
      i += 1;
      continue;
    }
    if (char === "(") {
      tokens.push({ type: "lp" });
      i += 1;
      continue;
    }
    if (char === ")") {
      tokens.push({ type: "rp" });
      i += 1;
      continue;
    }
    if (char === ",") {
      tokens.push({ type: "comma" });
      i += 1;
      continue;
    }
    if ("+-*/".includes(char)) {
      tokens.push({ type: "op", value: char as "+" | "-" | "*" | "/" });
      i += 1;
      continue;
    }
    if ((char >= "0" && char <= "9") || char === ".") {
      let raw = "";
      while (i < input.length && ((input[i] >= "0" && input[i] <= "9") || input[i] === ".")) {
        raw += input[i];
        i += 1;
      }
      tokens.push({ type: "num", value: Number(raw) });
      continue;
    }
    if (/[A-Za-z_]/.test(char)) {
      let raw = "";
      while (i < input.length && /[A-Za-z0-9_]/.test(input[i])) {
        raw += input[i];
        i += 1;
      }
      tokens.push({ type: "id", value: raw });
      continue;
    }
    throw new Error(`Caractere inválido na fórmula: ${char}`);
  }
  return tokens;
}

class Parser {
  private index = 0;
  constructor(
    private tokens: Token[],
    private vars: Record<string, number>,
  ) {}

  parse(): number {
    const value = this.expr();
    if (this.index !== this.tokens.length) throw new Error("Fórmula incompleta");
    return value;
  }

  private peek(): Token | undefined {
    return this.tokens[this.index];
  }

  private eat(): Token {
    const token = this.tokens[this.index];
    if (!token) throw new Error("Fórmula incompleta");
    this.index += 1;
    return token;
  }

  private expr(): number {
    let value = this.term();
    while (this.peek()?.type === "op" && (this.peek() as { value: string }).value.match(/[+-]/)) {
      const op = (this.eat() as { value: "+" | "-" }).value;
      const right = this.term();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }

  private term(): number {
    let value = this.unary();
    while (this.peek()?.type === "op" && (this.peek() as { value: string }).value.match(/[*/]/)) {
      const op = (this.eat() as { value: "*" | "/" }).value;
      const right = this.unary();
      value = op === "*" ? value * right : value / right;
    }
    return value;
  }

  private unary(): number {
    if (this.peek()?.type === "op" && (this.peek() as { value: string }).value === "-") {
      this.eat();
      return -this.unary();
    }
    return this.primary();
  }

  private primary(): number {
    const token = this.peek();
    if (!token) throw new Error("Fórmula incompleta");
    if (token.type === "num") {
      this.eat();
      return token.value;
    }
    if (token.type === "id") {
      this.eat();
      if (this.peek()?.type === "lp") {
        if (!FUNCS.has(token.value)) throw new Error(`Função não permitida: ${token.value}`);
        this.eat();
        const args: number[] = [];
        if (this.peek()?.type !== "rp") {
          args.push(this.expr());
          while (this.peek()?.type === "comma") {
            this.eat();
            args.push(this.expr());
          }
        }
        if (this.eat().type !== "rp") throw new Error("Parêntese não fechado");
        if (token.value === "min") return Math.min(...args);
        if (token.value === "max") return Math.max(...args);
        if (token.value === "abs") return Math.abs(args[0] ?? 0);
        return Math.round(args[0] ?? 0);
      }
      if (!(token.value in this.vars)) throw new Error(`Variável desconhecida: ${token.value}`);
      return Number(this.vars[token.value] ?? 0);
    }
    if (token.type === "lp") {
      this.eat();
      const value = this.expr();
      if (this.eat().type !== "rp") throw new Error("Parêntese não fechado");
      return value;
    }
    throw new Error("Expressão inválida");
  }
}

/** Fórmula vazia não é calculada (Q-10: expressões observadas continuam em branco até serem configuradas). */
export function evaluateFormula(expression: string | null | undefined, vars: Record<string, number>): number | null {
  if (!expression || !expression.trim()) return null;
  const value = new Parser(tokenize(expression), vars).parse();
  if (!Number.isFinite(value)) return null;
  return value;
}
