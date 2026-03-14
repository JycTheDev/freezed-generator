import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
  const cmd = vscode.commands.registerCommand(
    'freezedGenerator.fromJson',
    async () => {
      const workspaceFolders = vscode.workspace.workspaceFolders;
      if (!workspaceFolders) {
        vscode.window.showErrorMessage('No workspace folder open.');
        return;
      }
      const workspaceRoot = workspaceFolders[0].uri.fsPath;

      // Paste JSON
      const jsonInput = await vscode.window.showInputBox({
        prompt: 'Paste your JSON here',
        placeHolder: '{ "customer_id": "abc", "email": "johndoe@gmail.com" }',
        ignoreFocusOut: true,
      });
      if (!jsonInput) {
        return;
      }

      // Parse JSON
      let parsed: any;
      try {
        parsed = JSON.parse(jsonInput);
        if (
          typeof parsed !== 'object' ||
          parsed === null ||
          Array.isArray(parsed)
        ) {
          vscode.window.showErrorMessage(
            'JSON must be an object (not array or primitive)'
          );
          return;
        }
      } catch (e) {
        vscode.window.showErrorMessage('Invalid JSON: ' + (e as Error).message);
        return;
      }

      // Infer + confirm class name
      const inferredName = inferClassName(parsed);
      const rootName = await vscode.window.showInputBox({
        prompt: '✏️ Confirm or edit the class name',
        value: inferredName,
        ignoreFocusOut: true,
      });
      if (!rootName) {
        return;
      }

      // Ask for output directory
      const config = vscode.workspace.getConfiguration('freezedGenerator');
      const settingsFallback =
        config.get<string>('outputFolder') || 'lib/models';

      const directoryInput = await vscode.window.showInputBox({
        prompt: '📁 Output directory (leave blank to use default)',
        placeHolder: `Default: ${settingsFallback}  |  e.g. lib/features/auth/models`,
        ignoreFocusOut: true,
        value: '',
      });
      if (directoryInput === undefined) {
        return;
      }

      const relativePath =
        directoryInput.trim() !== '' ? directoryInput.trim() : settingsFallback;

      // Validate path is safe and within workspace
      if (path.isAbsolute(relativePath) || relativePath.includes('..')) {
        vscode.window.showErrorMessage(
          "Invalid path: must be relative and not contain '..'"
        );
        return;
      }

      const targetFolder = path.join(workspaceRoot, relativePath);
      const resolvedTarget = path.resolve(targetFolder);
      if (!resolvedTarget.startsWith(workspaceRoot)) {
        vscode.window.showErrorMessage(
          'Invalid path: must be within workspace'
        );
        return;
      }

      // Generate code
      const pascal = toPascal(rootName);
      if (!pascal) {
        vscode.window.showErrorMessage('Invalid class name');
        return;
      }
      const fileName = toSnake(pascal);
      const classMap = new Map<string, Field[]>();
      buildClass(pascal, parsed, classMap);
      const code = generateFreezed(rootName, classMap);

      // Ensure folder exists
      try {
        if (!fs.existsSync(targetFolder)) {
          fs.mkdirSync(targetFolder, { recursive: true });
        }
      } catch (e) {
        vscode.window.showErrorMessage(
          'Failed to create directory: ' + (e as Error).message
        );
        return;
      }

      // Write file
      const filePath = path.join(targetFolder, `${fileName}.dart`);
      try {
        if (fs.existsSync(filePath)) {
          const overwrite = await vscode.window.showWarningMessage(
            `${fileName}.dart already exists in ${relativePath}. Overwrite?`,
            'Yes',
            'No'
          );
          if (overwrite !== 'Yes') {
            return;
          }
        }
        fs.writeFileSync(filePath, code, 'utf8');
      } catch (e) {
        vscode.window.showErrorMessage(
          'Failed to write file: ' + (e as Error).message
        );
        return;
      }

      // Open the generated file immediately
      const doc = await vscode.workspace.openTextDocument(filePath);
      await vscode.window.showTextDocument(doc);

      vscode.window.showInformationMessage(
        `${pascal} generated → ${relativePath}/${fileName}.dart`
      );

      // Ask if they want to run build_runner
      const runBuild = await vscode.window.showInformationMessage(
        `Run build_runner to generate ${fileName}.freezed.dart & ${fileName}.g.dart?`,
        'Yes, run now',
        'Skip'
      );
      if (runBuild !== 'Yes, run now') {
        return;
      }

      // Run build_runner in the integrated terminal
      runBuildRunner(workspaceRoot);
    }
  );

  context.subscriptions.push(cmd);
}

// ─── Build runner ─────────────────────────────────────────────────────────────

function runBuildRunner(workspaceRoot: string) {
  // Reuse existing terminal or create a new one
  let terminal = vscode.window.terminals.find((t) => t.name === 'Build Runner');
  if (!terminal) {
    terminal = vscode.window.createTerminal({
      name: 'Build Runner',
      cwd: workspaceRoot,
    });
  }

  terminal.show(true); // true = don't steal focus from the editor
  terminal.sendText('dart run build_runner build --delete-conflicting-outputs');

  vscode.window.showInformationMessage(
    'Build runner started — check the terminal for progress.'
  );
}

// ─── Class name inference ─────────────────────────────────────────────────────

export function inferClassName(json: Record<string, any>): string {
  const keys = Object.keys(json);

  const idKey = keys.find((k) => k.endsWith('_id') || k.endsWith('Id'));
  if (idKey) {
    const base = idKey.replace(/_id$/i, '').replace(/Id$/, '');
    if (base.length > 1) {
      return toPascal(base);
    }
  }

  const nameKey = keys.find((k) => k.endsWith('_name') || k.endsWith('Name'));
  if (nameKey) {
    const base = nameKey.replace(/_name$/i, '').replace(/Name$/, '');
    if (base.length > 1) {
      return toPascal(base);
    }
  }

  if (json['type'] && typeof json['type'] === 'string') {
    return toPascal(json['type']);
  }

  const longest = keys.reduce((a, b) => (a.length > b.length ? a : b), keys[0]);
  return toPascal(longest.split('_')[0]);
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface Field {
  orig: string;
  dart: string;
  type: string;
  nullable: boolean;
  needsKey: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function toPascal(str: string): string {
  return str
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('');
}

export function toCamel(str: string): string {
  const parts = str.split(/[_\s-]+/).filter(Boolean);
  return (
    parts[0].toLowerCase() +
    parts
      .slice(1)
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join('')
  );
}

export function toSnake(str: string): string {
  return str.replace(/([A-Z])/g, (m, c, i) =>
    i > 0 ? '_' + c.toLowerCase() : c.toLowerCase()
  );
}

// ─── Type inference ───────────────────────────────────────────────────────────

export function inferType(
  value: any,
  key: string,
  classMap: Map<string, Field[]>
): { base: string; nullable: boolean } {
  if (value === null) {
    return { base: 'dynamic', nullable: true };
  }
  if (typeof value === 'boolean') {
    return { base: 'bool', nullable: false };
  }
  if (typeof value === 'number') {
    return {
      base: Number.isInteger(value) ? 'int' : 'double',
      nullable: false,
    };
  }
  if (typeof value === 'string') {
    return { base: 'String', nullable: false };
  }

  if (Array.isArray(value)) {
    const sample = value.find((v) => v !== null);
    if (!sample) {
      return { base: 'List<dynamic>', nullable: false };
    }
    const inner = inferType(sample, key, classMap);
    return {
      base: `List<${inner.nullable ? inner.base + '?' : inner.base}>`,
      nullable: false,
    };
  }

  if (typeof value === 'object') {
    const className = toPascal(key);
    buildClass(className, value, classMap);
    return { base: className, nullable: false };
  }

  return { base: 'dynamic', nullable: false };
}

// ─── Class builder ────────────────────────────────────────────────────────────

export function buildClass(
  className: string,
  obj: Record<string, any>,
  classMap: Map<string, Field[]>
) {
  if (classMap.has(className)) {
    return;
  }
  classMap.set(className, []);

  const fields: Field[] = Object.entries(obj).map(([k, v]) => {
    const dart = toCamel(k);
    const { base, nullable } = inferType(v, k, classMap);
    return { orig: k, dart, type: base, nullable, needsKey: k !== dart };
  });

  classMap.set(className, fields);
}

// ─── Code generator ───────────────────────────────────────────────────────────

export function generateFreezed(
  rootName: string,
  classMap: Map<string, Field[]>
): string {
  const pascal = toPascal(rootName);
  const fileName = toSnake(pascal);
  const lines: string[] = [];

  lines.push(`import 'package:freezed_annotation/freezed_annotation.dart';`);
  lines.push('');
  lines.push(`part '${fileName}.freezed.dart';`);
  lines.push(`part '${fileName}.g.dart';`);

  const order = [pascal, ...[...classMap.keys()].filter((k) => k !== pascal)];

  for (const cn of order) {
    const fields = classMap.get(cn);
    if (!fields) {
      continue;
    }

    lines.push('');
    lines.push('@freezed');
    lines.push(`class ${cn} with _\$${cn} {`);
    lines.push(`  const factory ${cn}({`);

    for (const f of fields) {
      const typeStr = f.nullable ? `${f.type}?` : f.type;
      const req = f.nullable ? '' : 'required ';
      const ann = f.needsKey ? `@JsonKey(name: '${f.orig}') ` : '';
      lines.push(`    ${ann}${req}${typeStr} ${f.dart},`);
    }

    lines.push(`  }) = _${cn};`);
    lines.push('');
    lines.push(`  factory ${cn}.fromJson(Map<String, dynamic> json) =>`);
    lines.push(`      _\$${cn}FromJson(json);`);
    lines.push('}');
  }

  return lines.join('\n');
}

export function deactivate() {}
