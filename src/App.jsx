import React, { useState, useEffect, useRef } from "react";
import axios from "axios";

/*
🎧 Smart Voice-Controlled Spotify Player
---------------------------------------
- Understands natural voice commands like "next song", "previous track", "pause", "resume", etc.
- Stores fetched tracks in sessionStorage
- Plays next/previous songs from local list without re-calling API
- Robust speech-to-intent mapping
*/

const numberWords = {
  one: 1, first: 1,
  two: 2, second: 2,
  three: 3, third: 3,
  four: 4, fourth: 4,
  five: 5, fifth: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10
};

function wordToNumber(word) {
  return numberWords[word?.toLowerCase()] || null;
}

// 🧠 Intent Detection System
function detectIntent(command) {
  const text = command.toLowerCase().trim();

  // Core intents
  if (/next( song| track)?/i.test(text) || text.includes("go next")) return "next";
  if (/previous( song| track)?/i.test(text) || text.includes("go back")) return "previous";
  if (/pause|stop|hold/i.test(text)) return "pause";
  if (/resume|continue|start/i.test(text)) return "resume";
  if (/repeat|again|replay/i.test(text)) return "repeat";

  // Direct play request by index
  const match = text.match(/play (?:the )?(first|second|third|fourth|fifth|one|two|three|four|five)/);
  if (match) {
    const index = wordToNumber(match[1]);
    if (index) return { type: "playByIndex", index: index - 1 };
  }

  // Song name search
  if (text.startsWith("play ")) {
    return { type: "search", query: text.replace(/^play /, "").trim() };
  }

  // Default: treat as search query
  return { type: "search", query: text };
}

export default function App() {
  const [query, setQuery] = useState("");
  const [tracks, setTracks] = useState(() => {
    const saved = sessionStorage.getItem("tracks");
    return saved ? JSON.parse(saved) : [];
  });
  const [currentTrack, setCurrentTrack] = useState(() => {
    const saved = sessionStorage.getItem("currentTrack");
    return saved ? JSON.parse(saved) : null;
  });
  const [isListening, setIsListening] = useState(false);

  const recognitionRef = useRef(null);
  const audioRef = useRef(null);

  // 🎵 Fetch songs from Spotify
  const searchSpotify = async (songName) => {
    if (!songName) return;
    try {
      const res = await axios.get(
  `${import.meta.env.VITE_SPOTIFY_API_URL}/${import.meta.env.VITE_SPOTIFY_API_KEY}/search`,
  { params: { q: songName, type: "track", limit: 10 } }
);
      const items = res.data.tracks.items;
      setTracks(items);
      sessionStorage.setItem("tracks", JSON.stringify(items));
      if (items.length > 0) playTrack(items[0]);
    } catch (error) {
      console.error("❌ API Error:", error);
    }
  };

  // ▶️ Play a song
  const playTrack = (track) => {
    if (!track?.preview_url) {
      alert("This song has no preview available.");
      return;
    }
    setCurrentTrack(track);
    sessionStorage.setItem("currentTrack", JSON.stringify(track));

    if (audioRef.current) {
      audioRef.current.src = track.preview_url;
      audioRef.current.play();
    }
  };

  // ⏭️ Next / ⏮️ Previous controls
  const playNext = () => {
    if (!tracks.length) return;
    const idx = tracks.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = (idx + 1) % tracks.length;
    playTrack(tracks[nextIdx]);
  };

  const playPrevious = () => {
    if (!tracks.length) return;
    const idx = tracks.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = (idx - 1 + tracks.length) % tracks.length;
    playTrack(tracks[prevIdx]);
  };

  // 🎙️ Handle Voice Commands
  const handleVoiceCommand = (command) => {
    const intent = detectIntent(command);
    console.log("🎤 Detected Intent:", intent);

    if (intent === "pause") audioRef.current?.pause();
    else if (intent === "resume") audioRef.current?.play();
    else if (intent === "next") playNext();
    else if (intent === "previous") playPrevious();
    else if (intent === "repeat") {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play();
      }
    } else if (typeof intent === "object" && intent.type === "playByIndex") {
      const { index } = intent;
      if (tracks[index]) playTrack(tracks[index]);
    } else if (typeof intent === "object" && intent.type === "search") {
      searchSpotify(intent.query);
    }
  };

  // 🧠 Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Speech recognition not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      const transcript =
        event.results[event.results.length - 1][0].transcript.trim().toLowerCase();
      console.log("🗣️ Voice Command:", transcript);
      handleVoiceCommand(transcript);
    };

    recognitionRef.current = recognition;
  }, []);

  const toggleVoice = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-950 text-white flex flex-col items-center p-6 relative">
      <h1 className="text-4xl font-extrabold mb-8 text-green-400">
        🎵 Smart Voice Controlled Music Player
      </h1>

      {/* Search + Voice Control */}
      <div className="flex w-full max-w-md space-x-3 mb-8">
        <input
          type="text"
          placeholder="Search a song or artist..."
          className="w-full p-3 rounded-xl bg-gray-800 border border-gray-700 text-white focus:ring-2 focus:ring-green-400"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          onClick={() => searchSpotify(query)}
          className="px-6 py-3 rounded-xl bg-green-500 hover:bg-green-600 font-semibold shadow-md"
        >
          🔍
        </button>
        <button
          onClick={toggleVoice}
          className={`px-6 py-3 rounded-xl font-semibold shadow-md ${
            isListening ? "bg-red-500" : "bg-blue-500"
          }`}
        >
          🎙️ {isListening ? "Stop" : "Voice"}
        </button>
      </div>

      {/* Current Track */}
      {currentTrack && (
        <div className="bg-gray-900/80 rounded-2xl shadow-2xl p-6 w-full max-w-md text-center border border-gray-700">
          <img
            src={currentTrack.album.images[0]?.url}
            alt={currentTrack.name}
            className="w-64 h-64 mx-auto rounded-2xl shadow-lg"
          />
          <h2 className="text-2xl font-bold text-green-300 mt-4">
            {currentTrack.name}
          </h2>
          <p className="text-gray-400 text-lg mb-4">
            {currentTrack.artists[0]?.name}
          </p>
          <audio ref={audioRef} controls className="w-full accent-green-500" />
        </div>
      )}

      {/* Song List */}
      {tracks.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 mt-8 max-w-6xl">
          {tracks.map((track, index) => (
            <div
              key={track.id}
              onClick={() => playTrack(track)}
              className="bg-gray-900/70 rounded-2xl p-4 text-center hover:bg-gray-800 transition-all border border-gray-700 hover:border-green-400 cursor-pointer"
            >
              <img
                src={track.album.images[0]?.url}
                alt={track.name}
                className="rounded-xl w-44 h-44 object-cover mx-auto mb-3"
              />
              <h3 className="font-semibold">{track.name}</h3>
              <p className="text-gray-400">{track.artists[0]?.name}</p>
              <small className="text-gray-500">#{index + 1}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
