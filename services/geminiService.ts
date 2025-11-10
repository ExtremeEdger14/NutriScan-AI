import { GoogleGenAI, Type } from "@google/genai";
import type { UserProfileData, AnalysisResult } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

const analysisSchema = {
    type: Type.OBJECT,
    properties: {
        verdict: {
            type: Type.STRING,
            description: 'The final verdict: "Good", "Okay", or "Bad".',
        },
        explanation: {
            type: Type.STRING,
            description: 'A brief, easy-to-understand explanation for the verdict, mentioning specific ingredients if relevant.',
        },
        problematicIngredients: {
            type: Type.ARRAY,
            items: {
                type: Type.STRING,
            },
            description: 'A list of ingredients that are problematic for the user. Can be an empty array.',
        },
        productName: {
            type: Type.STRING,
            description: 'A short, likely product name based on the ingredients (e.g., "Chocolate Chip Cookies").'
        }
    },
    required: ['verdict', 'explanation', 'problematicIngredients', 'productName'],
};


export const analyzeIngredients = async (profile: UserProfileData, imageFile: File): Promise<AnalysisResult> => {
  try {
    // Step 1: Extract text from the image
    const imagePart = await fileToGenerativePart(imageFile);
    
    const ocrResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
            parts: [
                { text: "Extract the text from this image of a food product's ingredient list. Return only the text of the ingredients." },
                imagePart,
            ],
        },
    });

    const ingredientsText = ocrResponse.text;

    if (!ingredientsText || !ingredientsText.trim()) {
        throw new Error("Could not extract any ingredients from the image. Please try again with a clearer picture.");
    }
    
    // Step 2: Analyze the extracted text based on the user's profile
    const analysisPrompt = `
      Based on the following user health profile, please analyze the provided ingredient list.

      **User Profile:**
      - Allergies/Intolerances: ${profile.allergies || 'None'}
      - Health Conditions: ${profile.conditions || 'None'}
      - Dietary Preferences: ${profile.diet || 'None'}
      - Health Goals: ${profile.goals || 'None'}

      **Ingredient List:**
      ${ingredientsText}

      Please provide a verdict ("Good", "Okay", or "Bad"), a brief explanation, a list of any ingredients that are problematic for this user, and a likely product name.
    `;
    
    const analysisResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: analysisPrompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: analysisSchema,
        },
    });
    
    const resultJson = analysisResponse.text.trim();
    const result: AnalysisResult = JSON.parse(resultJson);

    if (!['Good', 'Okay', 'Bad'].includes(result.verdict)) {
        result.verdict = 'Okay';
    }

    return result;

  } catch (error) {
    console.error("Error in analyzeIngredients:", error);
    let errorMessage = "An unknown error occurred during analysis.";
    if (error instanceof Error) {
        errorMessage = `Failed to analyze ingredients: ${error.message}`;
    }
    if (error instanceof SyntaxError) {
        errorMessage = "The AI returned an unexpected response format. Please try again.";
    }
    throw new Error(errorMessage);
  }
};


export const getIngredientExplanation = async (ingredient: string): Promise<string> => {
    try {
        const prompt = `
            Provide a very brief and easy-to-understand explanation for the food ingredient: "${ingredient}".
            The entire response should be very short and concise.
            Structure your response with markdown. Use bold for headings by wrapping them in double asterisks, like **This is a Heading**.
            Please include the following sections with these exact headings:
            - **What it is:** A single sentence defining it and its purpose.
            - **Common Sources:** A few examples of common foods where it's found.
            - **Potential Health Impacts:** A single sentence summarizing potential health effects.
            
            Keep the explanation clear for a general audience. Do not use any other markdown other than bold for headings.
        `;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                tools: [{ googleSearch: {} }],
            },
        });

        const explanation = response.text;
        if (!explanation) {
            return "No explanation could be found for this ingredient.";
        }
        return explanation;
    } catch (error) {
        console.error(`Error fetching explanation for ${ingredient}:`, error);
        let errorMessage = "An unknown error occurred while fetching the explanation.";
        if (error instanceof Error) {
            errorMessage = `Could not get explanation: ${error.message}`;
        }
        throw new Error(errorMessage);
    }
};