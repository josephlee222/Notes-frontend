// The names in a file: which it makes itself, and which it uses without having them. A name that is made anywhere in the file counts as made everywhere: what is said
// about code has to be right, rather than complete.
import { walk } from './parse.js';

/** What a pattern makes names for: add(node) for each, also those in { a, b: [c] }. */
export function namesIn(pattern, add) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') add(pattern);
  else if (pattern.type === 'ObjectPattern') pattern.properties.forEach((p) => namesIn(p.value || p.argument, add));
  else if (pattern.type === 'ArrayPattern') pattern.elements.forEach((e) => namesIn(e, add));
  else if (pattern.type === 'AssignmentPattern') namesIn(pattern.left, add);
  else if (pattern.type === 'RestElement') namesIn(pattern.argument, add);
}

/** Whether this is a name that stands for a value here (and not a key, a field or a label). */
export function isUse(node, parent) {
  if (!parent) return true;
  switch (parent.type) {
    case 'MemberExpression':
      return parent.object === node || parent.computed;
    case 'Property':
    case 'MethodDefinition':
    case 'PropertyDefinition':
      return parent.key !== node || parent.computed;
    case 'ImportSpecifier':
    case 'ImportDefaultSpecifier':
    case 'ImportNamespaceSpecifier':
    case 'ExportAllDeclaration':
    case 'LabeledStatement':
    case 'BreakStatement':
    case 'ContinueStatement':
    case 'MetaProperty':
      return false;
    case 'ExportSpecifier':
      return parent.local === node;
    default:
      return true;
  }
}

/**
 * { made, uses, imports }
 *   made      Map of name -> [{ kind: 'const', 'let', 'var', 'function', 'class', 'param' or 'import', node, statement }]
 *   uses      [{ name, node, parents }]: names that aren't made in this file
 *   imports   Map of name -> { source, name: what it is called there, node }
 */
export function scopeOf(tree) {
  const made = new Map();
  const imports = new Map();
  const all = [];
  walk(tree, (node, parents) => {
    const add = (kind, statement = node) => (id) => (made.get(id.name) || made.set(id.name, []).get(id.name)).push({ kind, node: id, statement });
    if (node.type === 'VariableDeclaration') node.declarations.forEach((d) => namesIn(d.id, add(node.kind)));
    else if (/Function/.test(node.type)) {
      if (node.id) add('function')(node.id);
      node.params.forEach((p) => namesIn(p, add('param')));
    } else if (/^Class(?:Decl|Expr)/.test(node.type) && node.id) add('class')(node.id);
    else if (node.type === 'CatchClause') namesIn(node.param, add('param'));
    else if (node.type === 'ImportDeclaration') {
      if (node.source.value === '') return;
      for (const s of node.specifiers) {
        add('import')(s.local);
        imports.set(s.local.name, { source: node.source.value, name: s.imported ? (s.imported.name ?? s.imported.value) : s.type === 'ImportNamespaceSpecifier' ? '*' : 'default', node: s });
      }
    } else if (node.type === 'Identifier' && isUse(node, parents.at(-1))) all.push({ name: node.name, node, parents: [...parents] });
  });
  return { made, imports, uses: all.filter(({ name }) => !made.has(name)), all };
}
