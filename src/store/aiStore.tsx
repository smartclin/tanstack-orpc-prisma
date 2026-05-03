// app/stores/aiStore.ts

import { EventClient } from "@tanstack/devtools-event-client";
import { Store } from "@tanstack/store";
import React from "react";

interface AIStoreState {
  recentQueries: Array<{
    query: string;
    response: string;
    timestamp: Date;
    confidence: number;
  }>;
  currentAnalysis: {
    symptoms: string[];
    suggestions: string[];
    isLoading: boolean;
  };
  tokenUsage: number;
}

export const aiStore = new Store<AIStoreState>({
  recentQueries: [],
  currentAnalysis: {
    symptoms: [],
    suggestions: [],
    isLoading: false
  },
  tokenUsage: 0
});

// DevTools panel for monitoring AI interactions
export const aiStoreDevtoolsPanel = {
  name: "🤖 AI Assistant",
  render: () => {
    const [state, setState] = React.useState(aiStore.state);

    React.useEffect(() => {
      const devtools = new EventClient({ pluginId: "ai-store" });
      aiStore.subscribe(() => devtools.emit("state", aiStore.state));
      return devtools.on("state", e => setState(e.payload));
    }, []);

    return (
      <div className='p-4'>
        <h2 className='mb-4 font-bold text-lg'>AI Assistant Metrics</h2>

        <div className='mb-4'>
          <div className='font-semibold text-sm'>Token Usage Today</div>
          <div className='font-bold text-2xl'>{state.tokenUsage.toLocaleString()}</div>
        </div>

        <div className='mb-4'>
          <h3 className='font-semibold'>Recent AI Queries</h3>
          <div className='max-h-96 space-y-2 overflow-auto'>
            {state.recentQueries
              .slice(-10)
              .reverse()
              .map((query, i) => (
                <div
                  className='rounded border p-2 text-sm'
                  key={i}
                >
                  <div className='font-medium text-blue-600'>Q: {query.query}</div>
                  <div className='mt-1 text-gray-600'>A: {query.response.substring(0, 100)}...</div>
                  <div className='mt-1 text-gray-400 text-xs'>
                    Confidence: {(query.confidence * 100).toFixed(0)}% |{new Date(query.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    );
  }
};
