// Which name in a file stands for which thing: two that are called the same aren't always one. (code/scope.js only knows the names of a whole file, which is enough for
// checks. Here everything hangs on it.)
import { inside } from '../../code/parse.js';
import { isUse, namesIn } from '../../code/scope.js';

const isFunction = (node) => /Function/.test(node.type);
const HAS_NAMES = /^(?:Program|BlockStatement|ForStatement|ForOfStatement|ForInStatement|SwitchStatement|CatchClause)$|Function|^Class/;

/**
 * { of, made }
 *   of     Map of a name's node -> what it stands for, or null for what comes from outside: the kit, the browser
 *   made   all that the file makes: [{ name, kind: 'const', 'let', 'var', 'function', 'class', 'param', 'catch' or 'import', node, uses: [nodes], sets: how often it is given
 *          another value, source, from: of an import, top: the statement at the top of the file that it is in, outer: whether it stands there itself }]
 */
export function scopesOf(tree) {
  const of = new Map();
  const made = [];
  const scopes = new Map();
  let top = null;
  function declare(scope, kind, more) {
    return (id) => {
      const there = scope.names.get(id.name);
      const one = there || { name: id.name, kind, node: id, uses: [], sets: 0, top, outer: !scope.up, ...more };
      if (!there) made.push(one);
      scope.names.set(id.name, one);
      of.set(id, one);
    };
  }
  (function look(node, scope, fn) {
    if (HAS_NAMES.test(node.type)) scopes.set(node, (scope = { names: new Map(), up: node.type === 'Program' ? null : scope }));
    if (node.type === 'Program') fn = scope;
    if (isFunction(node)) {
      if (node.type === 'FunctionDeclaration' && node.id) declare(scope.up, 'function')(node.id);
      else if (node.id) declare(scope, 'function')(node.id);
      node.params.forEach((p) => namesIn(p, declare(scope, 'param')));
      fn = scope;
    } else if (/^Class/.test(node.type) && node.id) declare(node.type === 'ClassDeclaration' ? scope.up : scope, 'class')(node.id);
    else if (node.type === 'VariableDeclaration') node.declarations.forEach((d) => namesIn(d.id, declare(node.kind === 'var' ? fn : scope, node.kind)));
    else if (node.type === 'CatchClause') namesIn(node.param, declare(scope, 'catch'));
    else if (node.type === 'ImportDeclaration') {
      for (const s of node.specifiers) declare(scope, 'import', { source: node.source.value, from: s.imported ? (s.imported.name ?? s.imported.value) : s.type === 'ImportNamespaceSpecifier' ? '*' : 'default' })(s.local);
    }
    for (const child of inside(node)) {
      if (node.type === 'Program') top = child;
      look(child, scope, fn);
    }
  })(tree, null, null);
  const parents = [];
  (function meet(node, scope) {
    scope = scopes.get(node) || scope;
    if (node.type === 'Identifier' && !of.has(node) && isUse(node, parents.at(-1))) {
      let at = scope;
      while (at && !at.names.has(node.name)) at = at.up;
      const one = at?.names.get(node.name) || null;
      of.set(node, one);
      one?.uses.push(node);
    }
    if (node.type === 'AssignmentExpression') changes(node.left, scope);
    if (node.type === 'UpdateExpression') changes(node.argument, scope);
    if (/^For(?:Of|In)Statement$/.test(node.type) && node.left.type !== 'VariableDeclaration') changes(node.left, scope);
    parents.push(node);
    inside(node).forEach((child) => meet(child, scope));
    parents.pop();
  })(tree, null);
  /** A name on the left of = gets another value. */
  function changes(left, scope) {
    namesIn(left, (id) => {
      let at = scope;
      while (at && !at.names.has(id.name)) at = at.up;
      if (at) at.names.get(id.name).sets++;
    });
  }
  return { of, made };
}
