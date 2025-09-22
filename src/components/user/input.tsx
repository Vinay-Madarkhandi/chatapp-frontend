"use client";

import { useEffect, useState, useRef } from "react";
import { motion } from "motion/react";
import { User, Bot, Moon, Sun, Copy, Check } from "lucide-react";
import { PlaceholdersAndVanishInput } from "../ui/placeholders-and-vanish-input";

interface Message {
  id: string;
  content: string;
  isUser: boolean;
  timestamp: Date;
}

export function PlaceholdersAndVanishInputDemo() {
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [currentResponse, setCurrentResponse] = useState("");
  const [isDarkMode, setIsDarkMode] = useState(true);

  // Use refs to prevent duplicate messages and handle scroll
  const currentResponseRef = useRef("");
  const isProcessingTurnComplete = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Cool placeholders for the input
  const placeholders = [
    "Ask me anything about coding...",
    "Need help with React or Next.js?",
    "Want to build something awesome?",
    "Got a programming question?",
    "Let's solve problems together!",
    "What can I help you create today?",
  ];

  // Toggle dark mode
  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };

  useEffect(() => {
    const websocketUrl =
      process.env.NEXT_PUBLIC_WEBSOCKET_URL || "ws://localhost:8080";
    const socket = new WebSocket(websocketUrl);

    socket.onopen = () => {
      console.log("Connected to backend WS");
    };

    socket.onmessage = (event) => {
      console.log("Message from Gemini:", event.data);

      try {
        const data = JSON.parse(event.data);

        // Handle error messages
        if (data.error) {
          console.error("Error from server:", data.error);
          const errorMessage: Message = {
            id: Date.now().toString(),
            content: "❌ Error: " + data.error,
            isUser: false,
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, errorMessage]);
          setIsLoading(false);
          setIsTyping(false);
          setCurrentResponse("");
          currentResponseRef.current = "";
          isProcessingTurnComplete.current = false;
          return;
        }

        // Handle streaming content from Gemini
        if (
          data.serverContent &&
          data.serverContent.modelTurn &&
          data.serverContent.modelTurn.parts
        ) {
          // Extract text from the current chunk
          const textChunk = data.serverContent.modelTurn.parts
            .map((part: any) => part.text || "")
            .join("");

          // Update refs and state
          currentResponseRef.current += textChunk;
          setCurrentResponse(currentResponseRef.current);
          setIsTyping(true);
        }

        // Handle turn completion
        if (data.serverContent && data.serverContent.turnComplete) {
          console.log("Turn completed");

          // Prevent duplicate processing
          if (isProcessingTurnComplete.current) {
            return;
          }
          isProcessingTurnComplete.current = true;

          setIsLoading(false);
          setIsTyping(false);

          // Add the complete response as a message only once
          if (currentResponseRef.current.trim()) {
            const aiMessage: Message = {
              id: Date.now().toString(),
              content: currentResponseRef.current,
              isUser: false,
              timestamp: new Date(),
            };
            setMessages((prev) => [...prev, aiMessage]);
          }

          // Reset everything
          setCurrentResponse("");
          currentResponseRef.current = "";
          isProcessingTurnComplete.current = false;

          // Optional: Add usage metadata to console
          if (data.usageMetadata) {
            console.log("Usage metadata:", data.usageMetadata);
          }
        }
      } catch (error) {
        console.error("Error parsing message:", error);
        // Handle non-JSON messages if any
        setCurrentResponse((prev) => prev + event.data);
      }
    };

    socket.onerror = (error) => {
      console.log("WebSocket error:", error);
      setIsLoading(false);
    };

    socket.onclose = () => {
      console.log("WebSocket closed");
      setIsLoading(false);
    };

    setWs(socket);

    // Cleanup on unmount
    return () => {
      socket.close();
    };
  }, []);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    const scrollToBottom = () => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }
    };

    // Small delay to ensure DOM is updated
    const timeoutId = setTimeout(scrollToBottom, 100);
    return () => clearTimeout(timeoutId);
  }, [messages, currentResponse, isTyping]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    console.log(e.target.value);
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Get the value from the form input
    const formData = new FormData(e.currentTarget);
    const inputElement = e.currentTarget.querySelector(
      "input"
    ) as HTMLInputElement;
    const messageValue = inputElement?.value || "";

    if (!messageValue.trim()) {
      return; // Don't send empty messages
    }

    try {
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        console.warn("WebSocket is not yet connected!");
        return;
      }

      // Add user message to chat
      const userMessage: Message = {
        id: Date.now().toString(),
        content: messageValue,
        isUser: true,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);

      // Clear input and show loading
      setInputValue("");
      setIsLoading(true);
      setIsTyping(false);
      setCurrentResponse("");

      // Reset refs
      currentResponseRef.current = "";
      isProcessingTurnComplete.current = false;

      const payload = {
        clientContent: {
          turns: [
            {
              parts: [{ text: messageValue }],
            },
          ],
          turnComplete: true,
        },
      };

      console.log("Sending message:", payload);
      ws?.send(JSON.stringify(payload));

      // Clear the input field manually
      if (inputElement) {
        inputElement.value = "";
      }
    } catch (error) {
      console.error("Error submitting:", error);
      setIsLoading(false);
    }
  };

  return (
    <div
      className={`flex flex-col h-screen w-full max-w-full transition-colors duration-300 chat-container ${
        isDarkMode ? "bg-black text-white" : "bg-white text-black"
      }`}
      style={{
        height: "100vh",
        /* @ts-ignore */
        height: "100dvh", // Dynamic viewport height for mobile
      }}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b transition-colors duration-300 ${
          isDarkMode ? "border-gray-800 bg-black" : "border-gray-200 bg-white"
        }`}
      >
        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className={`p-1.5 sm:p-2 rounded-full transition-colors duration-300 ${
              isDarkMode ? "bg-white" : "bg-black"
            }`}
          >
            <Bot
              className={`w-5 h-5 sm:w-6 sm:h-6 transition-colors duration-300 ${
                isDarkMode ? "text-black" : "text-white"
              }`}
            />
          </div>
          <div className="min-w-0 flex-1">
            <h1
              className={`text-lg sm:text-2xl font-bold transition-colors duration-300 truncate ${
                isDarkMode ? "text-white" : "text-black"
              }`}
            >
              AI Assistant
            </h1>
            <p
              className={`text-xs sm:text-sm transition-colors duration-300 ${
                isDarkMode ? "text-gray-400" : "text-gray-600"
              }`}
            >
              Powered by Gemini
            </p>
          </div>
        </div>

        {/* Dark mode toggle */}
        <button
          onClick={toggleDarkMode}
          className={`p-2 rounded-full transition-all duration-300 hover:scale-110 flex-shrink-0 ${
            isDarkMode
              ? "bg-gray-800 text-white hover:bg-gray-700"
              : "bg-gray-100 text-black hover:bg-gray-200"
          }`}
        >
          {isDarkMode ? (
            <Sun className="w-4 h-4 sm:w-5 sm:h-5" />
          ) : (
            <Moon className="w-4 h-4 sm:w-5 sm:h-5" />
          )}
        </button>
      </div>

      {/* Chat Messages */}
      <div
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 sm:py-6 scroll-smooth-mobile"
      >
        <div className="max-w-none sm:max-w-4xl mx-auto space-y-4 sm:space-y-6">
          {messages.length === 0 ? (
            <div className="text-center py-8 sm:py-12 px-4">
              <div
                className={`p-3 sm:p-4 rounded-full w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-4 flex items-center justify-center transition-colors duration-300 ${
                  isDarkMode ? "bg-white" : "bg-black"
                }`}
              >
                <Bot
                  className={`w-6 h-6 sm:w-8 sm:h-8 transition-colors duration-300 ${
                    isDarkMode ? "text-black" : "text-white"
                  }`}
                />
              </div>
              <h3
                className={`text-lg sm:text-xl font-semibold mb-2 transition-colors duration-300 ${
                  isDarkMode ? "text-white" : "text-black"
                }`}
              >
                How can I help you today?
              </h3>
              <p
                className={`text-sm transition-colors duration-300 ${
                  isDarkMode ? "text-gray-400" : "text-gray-600"
                }`}
              >
                Ask me anything, and I'll do my best to assist you!
              </p>
            </div>
          ) : (
            messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                isDarkMode={isDarkMode}
              />
            ))
          )}

          {/* Show streaming response while typing */}
          {(isLoading || isTyping || currentResponse) && (
            <div className="flex items-start gap-2 sm:gap-3">
              <div
                className={`p-1.5 sm:p-2 rounded-full flex-shrink-0 transition-colors duration-300 ${
                  isDarkMode ? "bg-white" : "bg-black"
                }`}
              >
                <Bot
                  className={`w-4 h-4 sm:w-5 sm:h-5 transition-colors duration-300 ${
                    isDarkMode ? "text-black" : "text-white"
                  }`}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div
                  className={`rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border transition-colors duration-300 ${
                    isDarkMode
                      ? "bg-gray-900 border-gray-800 text-white"
                      : "bg-gray-50 border-gray-200 text-black"
                  }`}
                >
                  {isLoading && !currentResponse ? (
                    <TypingIndicator isDarkMode={isDarkMode} />
                  ) : (
                    <div className="text-sm leading-relaxed break-words select-text">
                      <MessageContent
                        content={currentResponse}
                        isDarkMode={isDarkMode}
                      />
                      {isTyping && (
                        <span className="animate-pulse ml-1">|</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Scroll anchor */}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div
        className={`border-t p-3 sm:p-6 transition-colors duration-300 ${
          isDarkMode ? "border-gray-800 bg-black" : "border-gray-200 bg-white"
        }`}
      >
        <div className="max-w-none sm:max-w-4xl mx-auto">
          <PlaceholdersAndVanishInput
            placeholders={placeholders}
            onChange={handleChange}
            onSubmit={onSubmit}
            isDarkMode={isDarkMode}
          />
        </div>
      </div>
    </div>
  );
}

// Message Bubble Component
function MessageBubble({
  message,
  isDarkMode,
}: {
  message: Message;
  isDarkMode: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex items-start gap-2 sm:gap-3 ${
        message.isUser ? "flex-row-reverse" : ""
      }`}
    >
      <div
        className={`p-1.5 sm:p-2 rounded-full flex-shrink-0 transition-colors duration-300 ${
          message.isUser
            ? isDarkMode
              ? "bg-white"
              : "bg-black"
            : isDarkMode
            ? "bg-white"
            : "bg-black"
        }`}
      >
        {message.isUser ? (
          <User
            className={`w-4 h-4 sm:w-5 sm:h-5 transition-colors duration-300 ${
              isDarkMode ? "text-black" : "text-white"
            }`}
          />
        ) : (
          <Bot
            className={`w-4 h-4 sm:w-5 sm:h-5 transition-colors duration-300 ${
              isDarkMode ? "text-black" : "text-white"
            }`}
          />
        )}
      </div>
      <div
        className={`flex-1 min-w-0 ${
          message.isUser
            ? "max-w-[85%] sm:max-w-[80%]"
            : "max-w-[90%] sm:max-w-[85%]"
        }`}
      >
        <div
          className={`rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border transition-colors duration-300 break-words ${
            message.isUser
              ? isDarkMode
                ? "bg-gray-900 border-gray-800 text-white ml-auto"
                : "bg-gray-100 border-gray-300 text-black ml-auto"
              : isDarkMode
              ? "bg-gray-900 border-gray-800 text-white"
              : "bg-gray-100 border-gray-300 text-black"
          }`}
        >
          <div className="text-sm leading-relaxed select-text">
            <MessageContent content={message.content} isDarkMode={isDarkMode} />
          </div>
        </div>
        <div
          className={`text-xs mt-1 px-1 transition-colors duration-300 ${
            message.isUser ? "text-right" : "text-left"
          } ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}
        >
          {message.timestamp.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </div>
    </motion.div>
  );
}

// Message Content Component with Code Block Support
function MessageContent({
  content,
  isDarkMode,
}: {
  content: string;
  isDarkMode: boolean;
}) {
  const renderContent = (text: string) => {
    // Split by code blocks (```...```)
    const parts = text.split(/(```[\s\S]*?```)/g);

    return parts.map((part, index) => {
      if (part.startsWith("```") && part.endsWith("```")) {
        // This is a code block
        const codeContent = part.slice(3, -3);
        const lines = codeContent.split("\n");
        const language = lines[0].trim();
        const code = lines.slice(1).join("\n");

        return (
          <CodeBlock
            key={index}
            code={code}
            language={language}
            isDarkMode={isDarkMode}
          />
        );
      } else {
        // This is regular text - handle inline code
        return (
          <div key={index} className="whitespace-pre-wrap">
            {part.split(/(`[^`]+`)/g).map((segment, segIndex) => {
              if (segment.startsWith("`") && segment.endsWith("`")) {
                // Inline code
                return (
                  <code
                    key={segIndex}
                    className={`px-1.5 py-0.5 rounded text-sm font-mono transition-colors duration-300 ${
                      isDarkMode
                        ? "bg-gray-800 text-white"
                        : "bg-gray-200 text-black"
                    }`}
                  >
                    {segment.slice(1, -1)}
                  </code>
                );
              }
              return segment;
            })}
          </div>
        );
      }
    });
  };

  return <>{renderContent(content)}</>;
}

// Code Block Component (Black & White Design)
function CodeBlock({
  code,
  language,
  isDarkMode,
}: {
  code: string;
  language: string;
  isDarkMode: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy code:", err);
    }
  };

  return (
    <div className="my-3 sm:my-4 relative">
      {/* Code block header */}
      <div
        className={`flex items-center justify-between px-3 sm:px-4 py-2 rounded-t-lg border transition-colors duration-300 ${
          isDarkMode
            ? "bg-white text-black border-gray-300"
            : "bg-gray-900 text-white border-gray-700"
        }`}
      >
        <span className="text-xs sm:text-sm font-medium font-mono truncate">
          {language || "code"}
        </span>
        <button
          onClick={copyToClipboard}
          className={`flex items-center gap-1 sm:gap-2 px-2 py-1 rounded text-xs transition-all duration-300 hover:scale-105 flex-shrink-0 ${
            isDarkMode
              ? "hover:bg-gray-100 text-gray-700 hover:text-black"
              : "hover:bg-gray-800 text-gray-300 hover:text-white"
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3 h-3" />
              <span className="hidden sm:inline">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span className="hidden sm:inline">Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code content */}
      <div
        className={`p-3 sm:p-4 rounded-b-lg border border-t-0 overflow-x-auto transition-colors duration-300 ${
          isDarkMode
            ? "bg-white border-gray-300"
            : "bg-gray-900 border-gray-700"
        }`}
      >
        <pre className="text-xs sm:text-sm">
          <code
            className={`font-mono leading-relaxed transition-colors duration-300 whitespace-pre ${
              isDarkMode ? "text-gray-800" : "text-gray-100"
            }`}
          >
            {code}
          </code>
        </pre>
      </div>
    </div>
  );
}

// Typing Indicator Component
function TypingIndicator({ isDarkMode }: { isDarkMode: boolean }) {
  return (
    <div className="flex items-center gap-1">
      <span
        className={`text-sm transition-colors duration-300 ${
          isDarkMode ? "text-gray-400" : "text-gray-600"
        }`}
      >
        AI is thinking
      </span>
      <div className="flex gap-1 ml-2">
        <motion.div
          className={`w-2 h-2 rounded-full transition-colors duration-300 ${
            isDarkMode ? "bg-white" : "bg-black"
          }`}
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: 0 }}
        />
        <motion.div
          className={`w-2 h-2 rounded-full transition-colors duration-300 ${
            isDarkMode ? "bg-white" : "bg-black"
          }`}
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: 0.2 }}
        />
        <motion.div
          className={`w-2 h-2 rounded-full transition-colors duration-300 ${
            isDarkMode ? "bg-white" : "bg-black"
          }`}
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: 0.4 }}
        />
      </div>
    </div>
  );
}
