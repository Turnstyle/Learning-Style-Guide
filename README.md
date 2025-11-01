# AI Learning Style Audit

A short, voice-driven conversation that discovers how you learn best and turns it into a simple, actionable plan. This project uses the Google Gemini API to facilitate a real-time conversation and generate a personalized summary.

## Features

-   **Voice-First Interface:** Engage in a natural conversation with an AI to explore your learning habits.
-   **Personalized Summary:** Receive a detailed "Learning Style Plan" (450–700 words) at the end of the conversation.
-   **Metacognition Focus:** The app is designed to help you "think about your thinking," a key skill for more effective learning.
-   **Actionable Advice:** The summary includes a 3-step strategy, a concrete next action, and relevant tool suggestions.
-   **Privacy by Design:** Conversations are not stored. The entire process is ephemeral and requires no user accounts or personal information.
-   **Modern UI:** A clean, dark-mode, mobile-first interface built with React and Tailwind CSS.

## How It Works

1.  **Start Conversation:** The user initiates a live conversation by clicking the "Start Live Conversation" button.
2.  **Speak Naturally:** The app uses the microphone to stream the user's voice to the Gemini API. The user talks about their learning goals, challenges, and preferences.
3.  **Live Interaction:** The Gemini model responds with its own voice, asking guiding questions to gather the necessary information.
4.  **End & Summarize:** When the conversation ends (either manually or after the 8-minute timer), the full transcript is sent to the Gemini API for summarization.
5.  **View Your Plan:** The app displays the final, polished "Learning Style Plan," which can be copied to the clipboard.

## Tech Stack

-   **Frontend:** [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/)
-   **Styling:** [Tailwind CSS](https://tailwindcss.com/) (via CDN)
-   **AI Model:** [Google Gemini API](https://ai.google.dev/gemini-api) (`@google/genai` package) for live conversation and summarization.
-   **Dependencies:** Loaded via an `importmap` for a buildless development experience.

## Getting Started

To run this project, you'll need a Google Gemini API key. The application is designed to run in an environment where the `API_KEY` is provided as an environment variable (`process.env.API_KEY`).

1.  **Get an API Key:**
    -   Visit [Google AI Studio](https://aistudio.google.com/app/apikey) to generate your API key.

2.  **Clone the Repository:**
    ```bash
    git clone <repository-url>
    cd <repository-directory>
    ```

3.  **Install Development Dependencies:**
    - To run a local server, you'll need to install the dependencies listed in `package.json`.
    ```bash
    npm install
    ```

4.  **Run the App:**
    -   This project is set up to run directly in the browser without a build step. For the best experience, use the provided script to run a local server:
    ```bash
    npm start
    ```
    -   This will launch a server and you can navigate to the provided local URL (e.g., `http://localhost:3000`). You will need to ensure your `API_KEY` is available in this local environment for the app to function.

## File Structure

```
.
├── index.html            # Main HTML entry point, includes importmap for dependencies.
├── index.tsx             # Main React entry point, renders the App component.
├── App.tsx               # Core application component, manages state and UI views.
├── services/
│   └── geminiService.ts  # Handles all interactions with the Gemini API.
├── types.ts              # Contains shared TypeScript types and enums.
├── metadata.json         # Project metadata.
├── README.md             # This file.
└── package.json          # Project dependencies and scripts.
```

## Privacy

This application is designed with privacy as a top priority.
-   No conversation data, transcripts, or summaries are ever stored on a server.
-   All processing happens in real-time and is forgotten once you close the session.
-   No personal information, emails, or user accounts are required.