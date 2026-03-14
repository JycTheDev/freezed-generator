# Freezed Generator

[![Version](https://img.shields.io/badge/version-0.0.1-blue.svg)](https://marketplace.visualstudio.com/items?itemName=yourpublisher.freezed-generator)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Build Status](https://github.com/yourusername/freezed-generator/actions/workflows/ci.yml/badge.svg)](https://github.com/yourusername/freezed-generator/actions)

Generate Freezed models from JSON in one command for Flutter/Dart projects.

## Features

- 🚀 **One-Command Generation**: Paste JSON and generate Freezed classes instantly.
- 📁 **Flexible Output**: Customize output directories via settings.
- 🔧 **Build Runner Integration**: Automatically run `build_runner` to generate `.freezed.dart` and `.g.dart` files.
- 🛡️ **Type Inference**: Smart inference of Dart types from JSON (primitives, arrays, objects).
- 🎯 **VS Code Native**: Seamless integration with VS Code commands and keybindings.

## Installation

1. Open VS Code.
2. Go to Extensions (Ctrl+Shift+X).
3. Search for "Freezed Generator" and install.
4. Alternatively, download from [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=yourpublisher.freezed-generator).

## Usage

1. Open a Flutter/Dart project in VS Code.
2. Press `Cmd+Shift+F` (Mac) or `Ctrl+Shift+F` (Windows/Linux) to trigger the command, or use the Command Palette: `Freezed: Generate from JSON`.
3. Paste your JSON in the input box.
4. Confirm or edit the inferred class name.
5. Specify the output directory (or use the default from settings).
6. The extension generates the Freezed code, writes it to a file, and opens it.
7. Optionally, run `build_runner` to generate the associated files.

### Example

**Input JSON:**

```json
{
  "customer_id": "abc123",
  "email": "johndoe@gmail.com",
  "orders": [
    {
      "order_id": 1,
      "total": 99.99
    }
  ]
}
```

**Generated Code:**

```dart
import 'package:freezed_annotation/freezed_annotation.dart';

part 'customer.freezed.dart';
part 'customer.g.dart';

@freezed
class Customer with _$Customer {
  const factory Customer({
    @JsonKey(name: 'customer_id') required String customerId,
    required String email,
    required List<Order> orders,
  }) = _Customer;

  factory Customer.fromJson(Map<String, dynamic> json) => _$CustomerFromJson(json);
}

@freezed
class Order with _$Order {
  const factory Order({
    @JsonKey(name: 'order_id') required int orderId,
    required double total,
  }) = _Order;

  factory Order.fromJson(Map<String, dynamic> json) => _$OrderFromJson(json);
}
```

## Configuration

Set default output folder in VS Code settings:

```json
{
  "freezedGenerator.outputFolder": "lib/models"
}
```

## Requirements

- VS Code 1.105.0+
- Flutter/Dart project with Freezed dependency.

## Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for updates.

## License

MIT License. See [LICENSE](LICENSE) for details.
# freezed-generator
