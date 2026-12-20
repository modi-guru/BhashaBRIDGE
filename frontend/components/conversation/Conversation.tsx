
"use client";


import { useEffect, useRef, useState } from "react";
import type { Language } from "../../config/languages";
import {
  Languages,
  House,
  Bus,
  MessagesSquare,
  ShoppingBag,
  HeartPulse,
  Mic,
  Square,
  Send,
  Volume2,
  Download,
  Sparkles,
  ArrowLeft,
  Loader2,
  Bot,
  User,
  Lightbulb,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

type Role = {
  id: string;
  label: string;
};

type Scenario = {
  id: string;
  title: string;
  description: string;
  roles: Role[];
};

type Pronunciation = { english: string; hindi: string };
type PronunciationMode = "english" | "hindi" | "both" | "off";

function PronunciationGuide({ value, mode }: { value?: Pronunciation | null; mode: PronunciationMode }) {
  if (!value || mode === "off") return null;
  return (
    <div style={{ marginTop: 6, fontSize: "0.88rem", lineHeight: 1.6, overflowWrap: "anywhere" }}>
      {(mode === "english" || mode === "both") && value.english && (
        <div lang="en"><small>Say (English): </small>{value.english}</div>
      )}
      {(mode === "hindi" || mode === "both") && value.hindi && (
        <div lang="hi"><small>बोलें: </small>{value.hindi}</div>
      )}
    </div>
  );
}

type SuggestedReply = {
  pronunciation?: Pronunciation;
  text: string;
  hindi: string;
  english: string;
};

type Feedback = {
  pronunciation?: Pronunciation;
  correction_pronunciation?: Pronunciation | null;
  natural_phrase_pronunciation?: Pronunciation | null;
  target_language_response: string;
  hindi_explanation: string;
  english_translation: string;
  correction: string | null;
  natural_phrase: string | null;
  suggested_replies: SuggestedReply[];
};

type SessionResponse = {
  session_id: string;
  language: Language["id"];
  scenario_id: string;
  role_id: string;
  response: Feedback;
};

type Message = {
  role: "user" | "model";
  text: string;
  feedback?: Feedback;
};

const scenarioIcons = {
  renting: House,
  travel: Bus,
  locals: MessagesSquare,
  shopping: ShoppingBag,
  emergencies: HeartPulse,
};

async function apiFetch(
  path: string,
  options?: RequestInit
) {
  const response = await fetch(`${API}${path}`, options);

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));

    throw new Error(
      typeof error.detail === "string"
        ? error.detail
        : `Request failed: ${response.status}`
    );
  }

  return response;
}

export default function Conversation({ language, initialScenario }: { language: Language; initialScenario?: string }) {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [selectedScenario, setSelectedScenario] =
    useState<Scenario | null>(null);
  const [selectedRole, setSelectedRole] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [translationLanguage, setTranslationLanguage] = useState<"hindi" | "english">("hindi");
  const [pronunciationMode, setPronunciationMode] = useState<PronunciationMode>(language.id === "mr" ? "off" : "english");
  const [showHints, setShowHints] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const lifecycleRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const messagesRef = useRef<HTMLDivElement | null>(null);

  // Load scenarios from FastAPI.
  useEffect(() => {
    const controller = new AbortController();
    lifecycleRef.current = controller;
    apiFetch("/scenarios", { signal: controller.signal })
      .then((res) => res.json())
      .then((items: Scenario[]) => {
        if (controller.signal.aborted) return;
        setScenarios(items);
        const selected = items.find(item => item.id === initialScenario);
        if (selected) { setSelectedScenario(selected); setSelectedRole(selected.roles[0]?.id || ""); }
      })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });

    return () => {
      controller.abort();
      if (recorderRef.current) {
        recorderRef.current.onstop = null;
        if (recorderRef.current.state !== "inactive") recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach(
        (track) => track.stop()
      );
      audioRef.current?.pause();

      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, [initialScenario]);

  // Scroll to the latest conversation message.
  useEffect(() => {
    const panel = messagesRef.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [messages, busy, status]);

  function stopAudio() {
    audioRef.current?.pause();
    setSpeaking(false);
  }

  // Convert target-language response into playable audio.
  async function speak(text: string) {
    const signal = lifecycleRef.current?.signal;
    if (!signal || signal.aborted) return;
    stopAudio();
    setSpeaking(true);

    try {
      const response = await apiFetch("/voice/speak", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal,
        body: JSON.stringify({ text }),
      });

      const blob = await response.blob();
      if (signal.aborted) return;

      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }

      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;

      const audio = new Audio(url);
      audioRef.current = audio;

      audio.onended = () => setSpeaking(false);
      audio.onerror = () => {
        setSpeaking(false);
        setError("Audio playback failed.");
      };

      await audio.play();
    } catch {
      setSpeaking(false);
      setError(
        "Voice playback unavailable. You can still read the response or try the speaker button."
      );
    }
  }

  // Create a new roleplay session.
  async function startSession() {
    if (!selectedScenario || !selectedRole || busy) return;

    setBusy(true);
    setError("");
    setStatus("Preparing your conversation...");

    try {
      const response = await apiFetch("/sessions", {
        signal: lifecycleRef.current?.signal,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          language: language.id,
          scenario_id: selectedScenario.id,
          role_id: selectedRole,
        }),
      });

      const data: SessionResponse = await response.json();

      setSessionId(data.session_id);
      setFeedback(data.response);
      setShowHints(false);

      setMessages([
        {
          role: "model",
          text: data.response.target_language_response,
          feedback: data.response,
        },
      ]);

      setStatus(`Generating ${language.name} voice...`);
      await speak(data.response.target_language_response);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Session failed"
      );
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  // Send text to the existing conversation engine.
  async function sendMessage(text: string) {
    const message = text.trim();

    if (!message || !sessionId) return;

    stopAudio();
    setBusy(true);
    setError("");
    setStatus("Your AI coach is thinking...");

    setMessages((previous) => [
      ...previous,
      { role: "user", text: message },
    ]);

    setInput("");

    try {
      const response = await apiFetch("/chat", {
        signal: lifecycleRef.current?.signal,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          session_id: sessionId,
          message,
        }),
      });

      const data: SessionResponse = await response.json();

      setMessages((previous) => [
        ...previous,
        {
          role: "model",
          text: data.response.target_language_response,
          feedback: data.response,
        },
      ]);

      setFeedback(data.response);
      setShowHints(false);

      setStatus(`Generating ${language.name} voice...`);
      await speak(data.response.target_language_response);
    } catch (err) {
      setMessages((previous) => previous.slice(0, -1));
      setInput(message);

      setError(
        err instanceof Error ? err.message : "Chat failed"
      );
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  // Send recorded audio to Gemini transcription.
  async function processRecording(blob: Blob) {
    setBusy(true);
    setError("");
    setStatus("Transcribing your voice...");

    try {
      const formData = new FormData();

      const extension = blob.type.includes("mp4")
        ? "m4a"
        : blob.type.includes("ogg")
        ? "ogg"
        : "webm";

      formData.append(
        "file",
        blob,
        `recording.${extension}`
      );

      const response = await apiFetch(
        "/voice/transcribe",
        {
          method: "POST",
          signal: lifecycleRef.current?.signal,
          body: formData,
        }
      );

      const data = await response.json();

      if (!data.transcript?.trim()) {
        throw new Error("No speech detected.");
      }

      await sendMessage(data.transcript);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Transcription failed"
      );
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  // Start microphone recording.
  async function startRecording() {
    if (busy || recording) return;
    const signal = lifecycleRef.current?.signal;
    if (!signal || signal.aborted) return;

    stopAudio();
    setError("");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access unavailable.");
      }

      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: true,
        });

      if (signal.aborted) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;

      const formats = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];

      const mimeType = formats.find((format) =>
        MediaRecorder.isTypeSupported(format)
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;

      const chunks: Blob[] = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach(
          (track) => track.stop()
        );

        streamRef.current = null;

        const blob = new Blob(chunks, {
          type: recorder.mimeType || "audio/webm",
        });

        setRecording(false);

        if (blob.size > 0) {
          void processRecording(blob);
        } else {
          setError("No audio was recorded.");
          setBusy(false);
          setStatus("");
        }
      };

      recorder.start();

      setRecording(true);
      setStatus("Listening to you...");
    } catch {
      streamRef.current?.getTracks().forEach(
        (track) => track.stop()
      );

      setError(
        "Could not access microphone. Please check browser permissions."
      );
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;

    if (recorder?.state === "recording") {
      setBusy(true);
      setStatus("Processing recording...");
      recorder.stop();
    }
  }

  function resetSession() {
    stopAudio();
    setSessionId("");
    setMessages([]);
    setFeedback(null);
    setShowHints(false);
    setInput("");
    setError("");
    setStatus("");
  }

  const roleLabel =
    selectedScenario?.roles.find(
      (role) => role.id === selectedRole
    )?.label || "AI Partner";

  return (
    <div className="bb-conversation">


      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {!sessionId ? (
        <section className="landing">
          <h3>Choose your practice scenario</h3>

          <div className="scenario-grid">
            {scenarios.map((scenario) => {
              const Icon =
                scenarioIcons[
                  scenario.id as keyof typeof scenarioIcons
                ] || MessagesSquare;

              return (
                <button
                  key={scenario.id}
                  disabled={busy}
                  className={`scenario-card ${
                    selectedScenario?.id === scenario.id
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => {
                    setSelectedScenario(scenario);
                    setSelectedRole(
                      scenario.roles[0]?.id || ""
                    );
                  }}
                >
                  <div className="scenario-icon">
                    <Icon size={26} />
                  </div>

                  <h4>{scenario.title}</h4>
                  <p>{scenario.description}</p>
                  <small>
                    {scenario.roles.length} conversation roles
                  </small>
                </button>
              );
            })}
          </div>

          {selectedScenario && (
            <div className="role-panel">
              <h3>Choose your conversation partner</h3>

              <div className="role-options">
                {selectedScenario.roles.map((role) => (
                  <button
                    key={role.id}
                    disabled={busy}
                    className={`role-button ${
                      selectedRole === role.id
                        ? "active"
                        : ""
                    }`}
                    onClick={() => setSelectedRole(role.id)}
                  >
                    {role.label}
                  </button>
                ))}
              </div>

              <button
                className="primary-button"
                disabled={busy || !selectedRole}
                onClick={startSession}
              >
                {busy ? (
                  <Loader2 className="spin" size={20} />
                ) : (
                  <MessagesSquare size={20} />
                )}

                {busy ? status : "Start conversation"}
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="workspace">
          <div className="conversation-panel">
            <div className="conversation-header">
              <button
                className="icon-button"
                onClick={resetSession}
                disabled={busy || recording}
                title="Back to scenarios"
              >
                <ArrowLeft size={20} />
              </button>

              <div className="partner">
                <div className="avatar model-avatar">
                  <Bot size={24} />
                </div>
                <div>
                  <h3>{roleLabel}</h3>
                  <small>{language.name} conversation partner</small>
                </div>
              </div>

              <a
                className="download-button"
                href={`${API}/sessions/${sessionId}/download`}
                title="Download conversation"
              >
                <Download size={18} />
                <span>Download Chat</span>
              </a>
            </div>

            <div className="messages" ref={messagesRef}>
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`message-row ${message.role}`}
                >
                  <div className="avatar">
                    {message.role === "model" ? (
                      <Bot size={19} />
                    ) : (
                      <User size={19} />
                    )}
                  </div>

                  <div className="message-bubble">
                    <small>
                      {message.role === "model"
                        ? roleLabel
                        : "You"}
                    </small>

                    <p>{message.text}</p>
                    {message.role === "model" && <PronunciationGuide value={message.feedback?.pronunciation} mode={pronunciationMode} />}

                    {message.role === "model" && (
                      <button
                        className="listen-button"
                        disabled={busy || recording || speaking}
                        onClick={() => {
                          setFeedback(
                            message.feedback || null
                          );
                          setShowHints(false);
                          void speak(message.text);
                        }}
                      >
                        <Volume2 size={16} />
                        Listen
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {busy && (
                <div className="processing">
                  <Loader2 className="spin" size={18} />
                  {status}
                </div>
              )}

            </div>

            <div className="controls">
              <button
                className={`mic-button ${
                  recording ? "recording" : ""
                }`}
                disabled={busy && !recording}
                onClick={
                  recording
                    ? stopRecording
                    : startRecording
                }
                aria-label={
                  recording
                    ? "Stop recording"
                    : "Start recording"
                }
              >
                {recording ? (
                  <Square size={27} />
                ) : (
                  <Mic size={30} />
                )}
              </button>

              <strong>
                {recording
                  ? "Tap to stop recording"
                  : busy
                  ? "Please wait..."
                  : speaking
                  ? "Your partner is speaking"
                  : "Tap to speak"}
              </strong>

              <small>Speak in Hindi, English or {language.name}</small>

              {speaking && (
                <button
                  className="listen-button"
                  onClick={stopAudio}
                >
                  Stop playback
                </button>
              )}

              <form
                className="input-row"
                onSubmit={(event) => {
                  event.preventDefault();

                  if (!busy && !recording) {
                    void sendMessage(input);
                  }
                }}
              >
                <input
                  value={input}
                  onChange={(event) =>
                    setInput(event.target.value)
                  }
                  placeholder="Or type your message..."
                  maxLength={1000}
                  disabled={busy || recording}
                />

                <button
                  type="submit"
                  disabled={
                    busy || recording || !input.trim()
                  }
                  className="send-button"
                >
                  <Send size={20} />
                </button>
              </form>
            </div>
          </div>

          <aside className="coaching-panel">
            <div className="coach-title">
              <Sparkles size={23} />
              <div>
                <h3>Live AI Coaching</h3>
                <small>Learn with every conversation</small>
              </div>
            </div>

            <div className="feedback-card" style={{ marginBottom: 12 }}>
              <strong>Pronunciation guide</strong>
              <div className="language-toggle" role="group" aria-label="Pronunciation preference" style={{ flexWrap: "wrap" }}>
                {([ ["english", "English"], ["hindi", "हिंदी"], ["both", "Both"], ["off", "Off"] ] as const).map(([mode, label]) => (
                  <button key={mode} type="button" aria-pressed={pronunciationMode === mode}
                    className={pronunciationMode === mode ? "active" : ""}
                    onClick={() => setPronunciationMode(mode)}>{label}</button>
                ))}
              </div>
              <small>Read the sounds in a familiar script. Listen for accurate pronunciation.</small>
            </div>
            {feedback && (
              <>
                <div className="feedback-card explanation">
                  <div className="learning-heading">
                    <Languages size={18} />
                    <strong>Understand the conversation</strong>
                  </div>
                  <div className="language-toggle" aria-label="Translation language">
                    <button type="button" aria-pressed={translationLanguage === "hindi"}
                      className={translationLanguage === "hindi" ? "active" : ""}
                      onClick={() => setTranslationLanguage("hindi")}>हिंदी</button>
                    <button type="button" aria-pressed={translationLanguage === "english"}
                      className={translationLanguage === "english" ? "active" : ""}
                      onClick={() => setTranslationLanguage("english")}>English</button>
                  </div>
                  <p>{translationLanguage === "hindi" ? feedback.hindi_explanation : feedback.english_translation}</p>
                </div>

                {feedback !== messages[messages.length - 1]?.feedback && (
                  <button className="return-latest" type="button" onClick={() => {
                    setFeedback([...messages].reverse().find(m => m.role === "model")?.feedback ?? null);
                    setShowHints(false);
                  }}>Return to latest coaching</button>
                )}

                <div className="reply-assistance">
                  <button type="button" className="hint-toggle" aria-expanded={showHints}
                    onClick={() => setShowHints(previous => !previous)}>
                    <span className="learning-heading"><Lightbulb size={19} /> Need help answering?</span>
                    {showHints ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  {!showHints && <p className="hint-description">Try answering yourself, or reveal suggested {language.name} replies.</p>}
                  {showHints && (
                    <div className="suggested-replies">
                      {(feedback.suggested_replies ?? []).map((reply, index) => (
                        <div className="suggested-reply-card" key={index}>
                          <div className="suggested-reply-header">
                            <span className="reply-level">Option {index + 1}</span>
                            <button type="button" className="hint-listen-button"
                              disabled={busy || recording || speaking}
                              onClick={() => void speak(reply.text)}
                              aria-label={`Listen to suggested reply ${index + 1}`}>
                              <Volume2 size={17} />
                            </button>
                          </div>
                          <p className="suggested-marathi">{reply.text}</p>
                          <PronunciationGuide value={reply.pronunciation} mode={pronunciationMode} />
                          <p className="suggested-meaning">{translationLanguage === "hindi" ? reply.hindi : reply.english}</p>
                        </div>
                      ))}
                      <p className="hint-description">Listen, adapt the example to your situation, then speak in your own voice.</p>
                    </div>
                  )}
                </div>

                {feedback.correction && (
                  <div className="feedback-card correction">
                    <span>YOUR CORRECTION</span>
                    <p>{feedback.correction}</p>
                    <PronunciationGuide value={feedback.correction_pronunciation} mode={pronunciationMode} />
                    <button className="listen-button" disabled={busy || recording || speaking}
                      onClick={() => { if (feedback.correction) void speak(feedback.correction); }}>
                      <Volume2 size={17} /> Listen to correction
                    </button>
                  </div>
                )}

                {feedback.natural_phrase && (
                  <div className="feedback-card natural">
                    <span>SPEAK LIKE A LOCAL</span>
                    <p>{feedback.natural_phrase}</p>
                    <PronunciationGuide value={feedback.natural_phrase_pronunciation} mode={pronunciationMode} />
                    <button className="listen-button" disabled={busy || recording || speaking}
                      onClick={() => { if (feedback.natural_phrase) void speak(feedback.natural_phrase); }}>
                      <Volume2 size={17} /> Practice pronunciation
                    </button>
                  </div>
                )}
              </>
            )}

            <div className="coach-tip">
              <Sparkles size={18} />
              <p>
                Don&apos;t worry about mistakes.
                Every conversation is a step toward
                speaking confidently.
              </p>
            </div>
          </aside>
        </section>
      )}


    </div>
  );
}
