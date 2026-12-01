export {
  EditorState, StateField, StateEffect, Prec, Transaction, EditorSelection, Compartment,
} from "@codemirror/state";

export {
  EditorView, keymap, Decoration, WidgetType, placeholder,
  drawSelection, dropCursor,
} from "@codemirror/view";

export {
  history, historyKeymap, defaultKeymap, indentMore, indentLess,
} from "@codemirror/commands";

export {
  HighlightStyle, syntaxHighlighting, indentOnInput,
} from "@codemirror/language";

export { markdown } from "@codemirror/lang-markdown";
export { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
export { tags } from "@lezer/highlight";
