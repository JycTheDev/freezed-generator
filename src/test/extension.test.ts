const assert = require('assert');
import * as vscode from 'vscode';
import {
  inferClassName,
  toPascal,
  toCamel,
  toSnake,
  inferType,
  buildClass,
  generateFreezed,
} from '../extension';

suite('Freezed Generator Extension Test Suite', () => {
  vscode.window.showInformationMessage('Start all tests.');

  suite('Helper Functions', () => {
    test('toPascal converts to PascalCase', () => {
      assert.strictEqual(toPascal('hello_world'), 'HelloWorld');
      assert.strictEqual(toPascal('customer-id'), 'CustomerId');
    });

    test('toCamel converts to camelCase', () => {
      assert.strictEqual(toCamel('hello_world'), 'helloWorld');
      assert.strictEqual(toCamel('customer_id'), 'customerId');
    });

    test('toSnake converts to snake_case', () => {
      assert.strictEqual(toSnake('HelloWorld'), 'hello_world');
      assert.strictEqual(toSnake('customerId'), 'customer_id');
    });

    test('inferType handles primitives', () => {
      assert.deepStrictEqual(inferType('string', 'name', new Map()), {
        base: 'String',
        nullable: false,
      });
      assert.deepStrictEqual(inferType(42, 'age', new Map()), {
        base: 'int',
        nullable: false,
      });
      assert.deepStrictEqual(inferType(3.14, 'price', new Map()), {
        base: 'double',
        nullable: false,
      });
      assert.deepStrictEqual(inferType(true, 'active', new Map()), {
        base: 'bool',
        nullable: false,
      });
    });

    test('inferType handles arrays', () => {
      assert.deepStrictEqual(inferType([1, 2, 3], 'numbers', new Map()), {
        base: 'List<int>',
        nullable: false,
      });
    });

    test('inferType handles objects', () => {
      const classMap = new Map();
      assert.deepStrictEqual(inferType({ name: 'John' }, 'user', classMap), {
        base: 'User',
        nullable: false,
      });
      assert(classMap.has('User'));
    });

    test('inferClassName infers from keys', () => {
      const json = { customer_id: '123', email: 'test@example.com' };
      assert.strictEqual(inferClassName(json), 'Customer');
    });

    test('buildClass creates fields', () => {
      const classMap = new Map();
      buildClass('Test', { name: 'John', age: 30 }, classMap);
      const fields = classMap.get('Test');
      assert(fields);
      assert.strictEqual(fields.length, 2);
      assert.strictEqual(fields[0].dart, 'name');
      assert.strictEqual(fields[0].type, 'String');
    });

    test('generateFreezed produces valid code', () => {
      const classMap = new Map();
      buildClass('User', { name: 'John', age: 30 }, classMap);
      const code = generateFreezed('User', classMap);
      assert(code.includes('class User with _$User'));
      assert(code.includes('factory User.fromJson'));
    });
  });
});
