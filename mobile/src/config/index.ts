import Constants from 'expo-constants';

export const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '') || null;
/** With no backend address the app shows a fixed sample, and says so everywhere it appears. */
export const isDemoMode = apiUrl === null;
export const feedbackEmail = process.env.EXPO_PUBLIC_FEEDBACK_EMAIL?.trim() || null;
export const appVersion = Constants.expoConfig?.version ?? '';

export const PDF_DISCLAIMER =
  "AI-assisted transcription of a handwritten prescription. This document is not a replacement for the original doctor's prescription. Please verify unclear information with the prescribing doctor or a qualified pharmacist.";
