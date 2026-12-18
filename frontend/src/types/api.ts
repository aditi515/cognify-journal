export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface LoginResponseDto {
  token: string;
}

export interface UserRequestDto {
  name: string;
  email: string;
  password: string;
}

export interface UserResponseDto {
  id: number;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface JournalEntryRequestDto {
  title: string;
  content: string;
}

export interface JournalEntryResponseDto {
  id: number;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantRequestDto {
  query: string;
}

export interface AssistantResponseDto {
  answer: string;
}

export interface ErrorResponse {
  timestamp?: string;
  status: number;
  error: string;
  message: string;
  path?: string;
}

export type ApiMode = 'live' | 'demo';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isError?: boolean;
}
