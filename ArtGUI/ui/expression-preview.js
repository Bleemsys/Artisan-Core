const functions = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan,
  arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  exp: Math.exp, log: Math.log, log10: Math.log10, sqrt: Math.sqrt, abs: Math.abs,
};
export const expressionFunctions = Object.keys(functions);

const operators = new Map([
  ['+', [1, (a,b) => a+b]], ['-', [1, (a,b) => a-b]],
  ['*', [2, (a,b) => a*b]], ['/', [2, (a,b) => a/b]], ['%', [2, (a,b) => a%b]],
  ['**', [4, (a,b) => a**b]],
]);

// This interpreter is for the preview. The original text goes to Artisan.
export function compilePreview(source, variables, fields = []) {
  if (typeof source !== 'string' || !source.trim()) throw Error('Enter an expression to preview.');
  if (source.length > 4096) throw Error('Expression is too long for the preview.');
  const pattern = /\s*(\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[a-z_]\w*|\*\*|[+*/%()-])/iy;
  const tokens = [];
  const text = source.trim();
  while (pattern.lastIndex < text.length) {
    const match = pattern.exec(text);
    if (!match) throw Error('This expression contains syntax the preview does not support.');
    tokens.push(match[1]);
    if (tokens.length > 512) throw Error('Expression is too complex for the preview.');
  }

  const references = new Set();
  let index = 0;
  function close() {
    if (tokens[index++] !== ')') throw Error('Expected a closing parenthesis.');
  }
  function read(minimum = 0) {
    const token = tokens[index++];
    let left;
    if (token === '(') {
      left = read();
      close();
    } else if (token === '-' || token === '+') {
      const operand = read(3);
      left = scope => token === '-' ? -operand(scope) : operand(scope);
    } else if (token && Number.isFinite(Number(token))) {
      left = () => Number(token);
    } else if (token === 'pi') {
      left = () => Math.PI;
    } else if (variables.includes(token)) {
      left = scope => scope[token];
    } else if (Object.hasOwn(functions, token) && tokens[index] === '(') {
      index++;
      const arg = read();
      close();
      left = scope => functions[token](arg(scope));
    } else if (fields.includes(token)) {
      references.add(token);
      left = () => NaN;
    } else {
      throw Error(token ? 'Unsupported function or unknown symbol: ' + token : 'Expected a value.');
    }
    while (index < tokens.length) {
      const operator = tokens[index];
      const entry = operators.get(operator);
      if (!entry || entry[0] < minimum) break;
      index++;
      const [precedence, apply] = entry;
      const before = left;
      const right = read(precedence + (operator === '**' ? 0 : 1));
      left = scope => apply(before(scope), right(scope));
    }
    return left;
  }
  const evaluate = read();
  if (index !== tokens.length) throw Error('Unexpected token: ' + tokens[index]);
  return {evaluate, references: [...references]};
}
