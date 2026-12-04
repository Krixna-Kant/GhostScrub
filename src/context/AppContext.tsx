import React, { createContext, useContext, useReducer, type Dispatch } from 'react'
import type { AppState, AppAction, FileEntry } from '../lib/types'

function makeId(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}`
}

const initialState: AppState = {
  files: [],
  phase: 'idle',
}

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'ADD_FILES': {
      const newEntries: FileEntry[] = action.files.map((f) => ({
        id: makeId(f),
        file: f,
      }))
      // Deduplicate by id
      const existing = new Set(state.files.map((e) => e.id))
      const toAdd = newEntries.filter((e) => !existing.has(e.id))
      return {
        ...state,
        files: [...state.files, ...toAdd],
        phase: toAdd.length > 0 ? 'extracting' : state.phase,
      }
    }

    case 'SET_META': {
      const files = state.files.map((f) =>
        f.id === action.fileId ? { ...f, meta: action.meta } : f,
      )
      const allExtracted = files.every((f) => f.meta !== undefined || f.error !== undefined)
      return {
        ...state,
        files,
        phase: allExtracted ? 'extracted' : state.phase,
      }
    }

    case 'SET_ERROR': {
      const files = state.files.map((f) =>
        f.id === action.fileId ? { ...f, error: action.error } : f,
      )
      const allDone = files.every((f) => f.meta !== undefined || f.error !== undefined)
      return { ...state, files, phase: allDone ? 'extracted' : state.phase }
    }

    case 'SET_PHASE':
      return { ...state, phase: action.phase }

    case 'SET_SCRUB_RESULT': {
      const files = state.files.map((f) =>
        f.id === action.fileId ? { ...f, scrubResult: action.result } : f,
      )
      const allScrubbed = files
        .filter((f) => f.meta)
        .every((f) => f.scrubResult !== undefined)
      return {
        ...state,
        files,
        phase: allScrubbed ? 'done' : state.phase,
      }
    }

    case 'RESET':
      return initialState

    default:
      return state
  }
}

const AppStateContext = createContext<AppState>(initialState)
const AppDispatchContext = createContext<Dispatch<AppAction>>(() => {})

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>
        {children}
      </AppDispatchContext.Provider>
    </AppStateContext.Provider>
  )
}

export function useAppState() {
  return useContext(AppStateContext)
}

export function useAppDispatch() {
  return useContext(AppDispatchContext)
}
