import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanVoiceSearchTranscript,
  formatSpeechErrorMessage,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported
} from './speechSearch';

test('cleanVoiceSearchTranscript strips trailing punctuation and collapses whitespace', () => {
  assert.equal(cleanVoiceSearchTranscript('  Homem-Aranha.  '), 'Homem-Aranha');
  assert.equal(cleanVoiceSearchTranscript('Round   6?'), 'Round 6');
  assert.equal(cleanVoiceSearchTranscript('!'), '');
  assert.equal(cleanVoiceSearchTranscript(''), '');
});

test('getSpeechRecognitionConstructor detects standard and webkit constructors safely', () => {
  class FakeSpeech {}
  class FakeWebkitSpeech {}

  assert.equal(getSpeechRecognitionConstructor(undefined), null);
  assert.equal(getSpeechRecognitionConstructor({}), null);
  assert.equal(
    getSpeechRecognitionConstructor({ SpeechRecognition: FakeSpeech }),
    FakeSpeech
  );
  assert.equal(
    getSpeechRecognitionConstructor({ webkitSpeechRecognition: FakeWebkitSpeech }),
    FakeWebkitSpeech
  );
  assert.equal(
    isSpeechRecognitionSupported({ webkitSpeechRecognition: FakeWebkitSpeech }),
    true
  );
  assert.equal(isSpeechRecognitionSupported({}), false);
});

test('formatSpeechErrorMessage returns clear Portuguese guidance', () => {
  assert.match(formatSpeechErrorMessage('not-allowed'), /microfone/i);
  assert.match(formatSpeechErrorMessage('no-speech'), /Nenhuma fala/i);
  assert.match(formatSpeechErrorMessage('audio-capture'), /microfone/i);
  assert.match(formatSpeechErrorMessage('unknown'), /Google Chrome/i);
});
