import { loader } from '@monaco-editor/react';
// Editor core (find, folding, etc.) + only the Java grammar — not every language Monaco ships.
import * as monaco from 'monaco-editor/esm/vs/editor/edcore.main';
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';

// Bundle Monaco locally (the default loader pulls it from a CDN; PrepCoach runs fully offline).
// Imported only by the problem page, so the other pages never download the editor.
self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
loader.config({ monaco });
