
export interface UserProfileData {
  allergies: string;
  conditions: string;
  diet: string;
  goals: string;
}

export interface AnalysisResult {
  verdict: 'Good' | 'Okay' | 'Bad';
  explanation: string;
  problematicIngredients: string[];
  productName: string;
}

export interface HistoryItem {
  id: number;
  image: string; // Base64 encoded image
  result: AnalysisResult;
  customName?: string;
}