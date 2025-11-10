import React, { useState, useCallback, useRef, useEffect } from 'react';
import { analyzeIngredients, getIngredientExplanation } from './services/geminiService';
import type { UserProfileData, AnalysisResult, HistoryItem } from './types';
import { CameraIcon, ProfileIcon, CheckCircleIcon, ExclamationTriangleIcon, HistoryIcon, UploadIcon, SunIcon, MoonIcon, PencilIcon, TrashIcon } from './components/icons';

type View = 'profile' | 'scanner' | 'history';
type Theme = 'light' | 'dark';

type ManualIngredient = {
  id: number;
  value: string;
  isLoading: boolean;
  error: string | null;
  explanation: string | null;
};

const fileToBase64 = (file: File): Promise<string> => {
  const MAX_WIDTH = 400;
  const MAX_HEIGHT = 400;
  const QUALITY = 0.8;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      if (!event.target?.result) {
        return reject(new Error("FileReader did not return a result."));
      }
      const img = new Image();
      img.src = event.target.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('Could not get canvas context'));
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', QUALITY));
      };
      img.onerror = (error) => reject(error);
    };
    reader.onerror = (error) => reject(error);
  });
};

const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
    const htmlContent = content
        .split('\n')
        .map(line => line.trim())
        .filter(line => line)
        .map(line => {
            const boldedLine = line.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-gray-800 dark:text-gray-200">$1</strong>');
            return `<p class="mb-2 last:mb-0">${boldedLine}</p>`;
        })
        .join('');

    return <div className="text-gray-600 dark:text-gray-300" dangerouslySetInnerHTML={{ __html: htmlContent }} />;
};

const UserProfileForm: React.FC<{
  profile: UserProfileData;
  setProfile: React.Dispatch<React.SetStateAction<UserProfileData>>;
  onSave: () => void;
  theme: Theme;
  toggleTheme: () => void;
}> = ({ profile, setProfile, onSave, theme, toggleTheme }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  return (
    <div className="w-full max-w-lg mx-auto p-6 bg-white dark:bg-gray-800 rounded-2xl shadow-lg relative">
        <button
            onClick={toggleTheme}
            className="absolute top-4 right-4 p-2 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            aria-label="Toggle theme"
        >
            {theme === 'light' ? <MoonIcon className="w-6 h-6" /> : <SunIcon className="w-6 h-6" />}
        </button>
      <div className="flex items-center mb-6">
        <ProfileIcon className="w-8 h-8 text-indigo-500 dark:text-indigo-400 mr-3" />
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Your Health Profile</h1>
      </div>
      <p className="mb-6 text-gray-600 dark:text-gray-300">This helps us give you the most accurate analysis. Be as specific as you can!</p>
      <form onSubmit={(e) => { e.preventDefault(); onSave(); }} className="space-y-4">
        <div>
          <label htmlFor="allergies" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Allergies or Intolerances</label>
          <input
            type="text"
            name="allergies"
            id="allergies"
            value={profile.allergies}
            onChange={handleChange}
            placeholder="e.g., Peanuts, Gluten, Lactose"
            className="mt-1 block w-full px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label htmlFor="conditions" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Health Conditions</label>
          <input
            type="text"
            name="conditions"
            id="conditions"
            value={profile.conditions}
            onChange={handleChange}
            placeholder="e.g., Diabetes Type 2, High Blood Pressure"
            className="mt-1 block w-full px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label htmlFor="diet" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Dietary Preferences</label>
          <input
            type="text"
            name="diet"
            id="diet"
            value={profile.diet}
            onChange={handleChange}
            placeholder="e.g., Vegan, Keto, Low-FODMAP"
            className="mt-1 block w-full px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label htmlFor="goals" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Health Goals</label>
          <input
            type="text"
            name="goals"
            id="goals"
            value={profile.goals}
            onChange={handleChange}
            placeholder="e.g., Weight loss, Muscle gain, Reduce inflammation"
            className="mt-1 block w-full px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-gray-900 dark:text-white"
          />
        </div>
        <button
          type="submit"
          className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
        >
          Save & Start Scanning
        </button>
      </form>
    </div>
  );
};

const ResultDisplay: React.FC<{
    result: AnalysisResult;
    image: string;
    isEditable?: boolean;
    onSaveName?: (newName: string) => void;
    customName?: string;
}> = ({ result, image, isEditable = false, onSaveName, customName }) => {
    const { verdict, explanation, problematicIngredients, productName } = result;
    const [isEditing, setIsEditing] = useState(false);
    const [name, setName] = useState(customName || productName);

    useEffect(() => {
        setName(customName || productName);
    }, [customName, productName]);

    const handleSave = () => {
        if (onSaveName) {
            onSaveName(name);
        }
        setIsEditing(false);
    };

    const verdictStyles = {
        Good: 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200',
        Okay: 'bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200',
        Bad: 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200',
    };
    const VerdictIcon = verdict === 'Good' ? CheckCircleIcon : ExclamationTriangleIcon;

    return (
        <div className="w-full max-w-lg mx-auto p-6 bg-white dark:bg-gray-800 rounded-2xl shadow-lg">
            <div className="flex flex-col sm:flex-row gap-6">
                <img src={image} alt="Scanned product" className="w-full sm:w-1/3 h-auto object-cover rounded-lg shadow-md" />
                <div className="flex-1">
                    {isEditing ? (
                        <div className="flex items-center gap-2 mb-2">
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="block w-full px-3 py-1 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-gray-900 dark:text-white text-xl font-bold"
                                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                                autoFocus
                            />
                            <button onClick={handleSave} className="p-2 text-white bg-indigo-600 hover:bg-indigo-700 rounded-md">
                                <CheckCircleIcon className="w-5 h-5" />
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 mb-2 group">
                             <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 break-words">{name}</h2>
                            {isEditable && (
                                <button onClick={() => setIsEditing(true)} className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-500 hover:text-indigo-500">
                                    <PencilIcon />
                                </button>
                            )}
                        </div>
                    )}
                    <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${verdictStyles[verdict]}`}>
                        <VerdictIcon className="w-5 h-5 mr-1.5" />
                        {verdict} for you
                    </div>
                </div>
            </div>
            <div className="mt-6 space-y-4">
                <div>
                    <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">Explanation</h3>
                    <p className="text-gray-600 dark:text-gray-300">{explanation}</p>
                </div>
                {problematicIngredients.length > 0 && (
                    <div>
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">Problematic Ingredients</h3>
                        <ul className="flex flex-wrap gap-2">
                            {problematicIngredients.map((ing, i) => (
                                <li key={i} className="px-2.5 py-1 bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200 rounded-full text-sm font-mono">
                                    {ing}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
};

const ScannerView: React.FC<{
    onScan: (file: File) => void;
    setView: (view: View) => void;
}> = ({ onScan, setView }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const [manualIngredients, setManualIngredients] = useState<ManualIngredient[]>([{ id: Date.now(), value: '', isLoading: false, error: null, explanation: null }]);

    const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            onScan(file);
        }
    };
    
    const handleAddIngredientField = () => {
      setManualIngredients(prev => [...prev, { id: Date.now(), value: '', isLoading: false, error: null, explanation: null }]);
    };

    const handleRemoveIngredientField = (id: number) => {
        setManualIngredients(prev => {
            const newIngredients = prev.filter(ing => ing.id !== id);
            // If the list would become empty, reset to a single blank item instead.
            if (newIngredients.length === 0) {
                return [{ id: Date.now(), value: '', isLoading: false, error: null, explanation: null }];
            }
            return newIngredients;
        });
    };
    
    const handleManualIngredientChange = (id: number, value: string) => {
        setManualIngredients(prev => prev.map(ing => ing.id === id ? { ...ing, value } : ing));
    };

    const handleExplainIngredient = async (id: number) => {
        const ingredient = manualIngredients.find(ing => ing.id === id);
        if (!ingredient || !ingredient.value.trim()) return;

        setManualIngredients(prev => prev.map(ing => ing.id === id ? { ...ing, isLoading: true, error: null, explanation: null } : ing));
        try {
            const explanation = await getIngredientExplanation(ingredient.value);
            setManualIngredients(prev => prev.map(ing => ing.id === id ? { ...ing, isLoading: false, explanation } : ing));
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            setManualIngredients(prev => prev.map(ing => ing.id === id ? { ...ing, isLoading: false, error: errorMessage } : ing));
        }
    };

    const handleClearAllIngredients = () => {
        setManualIngredients([{ id: Date.now(), value: '', isLoading: false, error: null, explanation: null }]);
    };


    return (
      <div className="w-full max-w-lg mx-auto p-4 md:p-0">
        <div className="p-6 bg-white dark:bg-gray-800 rounded-2xl shadow-lg text-center">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">Ready to Scan</h1>
            <p className="mb-6 text-gray-600 dark:text-gray-300">Use your camera or upload a photo of an ingredient list.</p>
            <input type="file" accept="image/*" capture="environment" ref={cameraInputRef} onChange={handleFileSelect} className="hidden" />
            <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileSelect} className="hidden" />
        </div>

        <div className="mt-6 p-6 bg-white dark:bg-gray-800 rounded-2xl shadow-lg">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">Look Up an Ingredient</h2>
             <div className="space-y-4">
                {manualIngredients.map((ingredient, index) => (
                    <div key={ingredient.id}>
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                value={ingredient.value}
                                onChange={(e) => handleManualIngredientChange(ingredient.id, e.target.value)}
                                placeholder="e.g., Xanthan Gum"
                                className="flex-grow block w-full px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-gray-900 dark:text-white"
                            />
                             <button
                                onClick={() => handleExplainIngredient(ingredient.id)}
                                disabled={ingredient.isLoading || !ingredient.value.trim()}
                                className="flex-shrink-0 px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                {ingredient.isLoading ? (
                                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                ) : "Explain"}
                            </button>
                            <button
                                onClick={() => handleRemoveIngredientField(ingredient.id)}
                                className="flex-shrink-0 p-2 text-gray-400 hover:text-red-500 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                                aria-label="Remove ingredient"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                </svg>
                            </button>
                        </div>
                         {ingredient.explanation && (
                            <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg">
                                <MarkdownRenderer content={ingredient.explanation} />
                            </div>
                        )}
                        {ingredient.error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{ingredient.error}</p>}
                    </div>
                ))}
            </div>
            <div className="mt-4 flex justify-between items-center">
                <button
                    onClick={handleAddIngredientField}
                    className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500"
                >
                    + Add Another Ingredient
                </button>
                 {(manualIngredients.length > 1 || (manualIngredients.length > 0 && manualIngredients[0].value !== '')) && (
                     <button
                        onClick={handleClearAllIngredients}
                        className="text-sm font-medium text-red-600 dark:text-red-400 hover:text-red-500"
                    >
                        Clear All
                    </button>
                )}
            </div>
        </div>
        
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-gray-100/80 dark:bg-gray-900/80 backdrop-blur-sm border-t border-gray-200 dark:border-gray-700 md:hidden">
             <div className="flex gap-4 max-w-lg mx-auto">
                  <button
                    onClick={() => cameraInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 border border-transparent rounded-full shadow-sm text-lg font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                  >
                    <CameraIcon className="w-6 h-6" />
                    Scan
                  </button>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 border border-gray-300 dark:border-gray-600 rounded-full shadow-sm text-lg font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                  >
                    <UploadIcon className="w-6 h-6" />
                    Upload
                  </button>
            </div>
        </div>
      </div>
    );
};

const HistoryDisplay: React.FC<{
  history: HistoryItem[];
  onSelectItem: (item: HistoryItem) => void;
  onDeleteItem: (id: number) => void;
  onBack: () => void;
}> = ({ history, onSelectItem, onDeleteItem, onBack }) => {
    const [searchQuery, setSearchQuery] = useState('');

    const filteredHistory = history.filter(item => {
        if (!searchQuery.trim()) {
            return true;
        }
        // If a custom name exists, use it for the search. Otherwise, use the AI-generated product name.
        const nameToSearch = item.customName || item.result.productName;
        return nameToSearch.toLowerCase().includes(searchQuery.toLowerCase());
    }).sort((a, b) => b.id - a.id);

    return (
        <div className="w-full max-w-lg mx-auto p-6 bg-white dark:bg-gray-800 rounded-2xl shadow-lg">
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Scan History</h1>
            </div>
            <div className="mb-4">
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by product name..."
                    className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-gray-900 dark:text-white"
                />
            </div>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2 -mr-2">
                {history.length === 0 ? (
                    <p className="text-center text-gray-500 dark:text-gray-400 py-8">Your scan history is empty.</p>
                ) : filteredHistory.length === 0 ? (
                    <p className="text-center text-gray-500 dark:text-gray-400 py-8">No results for "{searchQuery}"</p>
                ) : (
                    filteredHistory.map(item => {
                        const verdictStyles = {
                            Good: 'bg-green-500',
                            Okay: 'bg-yellow-500',
                            Bad: 'bg-red-500',
                        };
                        const name = item.customName || item.result.productName;
                        const problematicPreview = item.result.problematicIngredients.slice(0, 2).join(', ');

                        return (
                            <div key={item.id} className="flex items-center gap-2">
                                <button onClick={() => onSelectItem(item)} className="flex-grow flex items-center gap-4 p-3 bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-700/50 rounded-lg transition-colors text-left">
                                    <img src={item.image} alt={name} className="w-16 h-16 object-cover rounded-md flex-shrink-0" />
                                    <div className="flex-1 overflow-hidden">
                                        <p className="font-bold text-gray-900 dark:text-gray-100 truncate">{name}</p>
                                        {item.result.problematicIngredients.length > 0 && (
                                             <p className="text-sm text-red-600 dark:text-red-400 truncate">
                                                Contains: {problematicPreview}{item.result.problematicIngredients.length > 2 ? '...' : ''}
                                            </p>
                                        )}
                                    </div>
                                    <div className={`w-3 h-3 rounded-full flex-shrink-0 ${verdictStyles[item.result.verdict]}`}></div>
                                </button>
                                <button 
                                    onClick={(e) => { e.stopPropagation(); onDeleteItem(item.id); }} 
                                    className="p-2 text-gray-400 hover:text-red-500 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex-shrink-0"
                                    aria-label="Delete item"
                                >
                                    <TrashIcon className="w-5 h-5" />
                                </button>
                            </div>
                        )
                    })
                )}
            </div>
        </div>
    );
};

const HistoryDetailModal: React.FC<{
    item: HistoryItem;
    onClose: () => void;
    onUpdateItem: (item: HistoryItem) => void;
}> = ({ item, onClose, onUpdateItem }) => {

    const handleSaveName = (newName: string) => {
        const updatedItem = { ...item, customName: newName };
        onUpdateItem(updatedItem);
    };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={onClose}>
            <div onClick={(e) => e.stopPropagation()}>
                <ResultDisplay
                    result={item.result}
                    image={item.image}
                    isEditable={true}
                    onSaveName={handleSaveName}
                    customName={item.customName}
                />
            </div>
        </div>
    );
};


export default function App() {
    const [view, setView] = useState<View>('profile');
    const [profile, setProfile] = useState<UserProfileData>({ allergies: '', conditions: '', diet: '', goals: '' });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
    const [scannedImage, setScannedImage] = useState<string | null>(null);
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [selectedHistoryItem, setSelectedHistoryItem] = useState<HistoryItem | null>(null);
    const [theme, setTheme] = useState<Theme>('light');
    const [itemToDelete, setItemToDelete] = useState<number | null>(null);

    useEffect(() => {
        const storedProfile = localStorage.getItem('userProfile');
        if (storedProfile) {
            setProfile(JSON.parse(storedProfile));
            setView('scanner');
        }
        const storedHistory = localStorage.getItem('scanHistory');
        if (storedHistory) {
            setHistory(JSON.parse(storedHistory));
        }
        
        const storedTheme = localStorage.getItem('theme');
        const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (storedTheme === 'dark' || (!storedTheme && systemPrefersDark)) {
            setTheme('dark');
            document.documentElement.classList.add('dark');
        } else {
            setTheme('light');
            document.documentElement.classList.remove('dark');
        }
    }, []);
    
    useEffect(() => {
        try {
            localStorage.setItem('scanHistory', JSON.stringify(history));
        } catch (e) {
            console.error("Failed to save history to localStorage:", e);
            setError("Could not save new scan. Storage might be full.");
        }
    }, [history]);
    
    const toggleTheme = () => {
        setTheme(prevTheme => {
            const newTheme = prevTheme === 'light' ? 'dark' : 'light';
            localStorage.setItem('theme', newTheme);
            if (newTheme === 'dark') {
                document.documentElement.classList.add('dark');
            } else {
                document.documentElement.classList.remove('dark');
            }
            return newTheme;
        });
    };

    const handleProfileSave = () => {
        localStorage.setItem('userProfile', JSON.stringify(profile));
        setView('scanner');
    };

    const handleScan = useCallback(async (file: File) => {
        setIsLoading(true);
        setError(null);
        setAnalysisResult(null);

        try {
            const base64Image = await fileToBase64(file);
            setScannedImage(base64Image);
            const result = await analyzeIngredients(profile, file);
            setAnalysisResult(result);
            
            const newHistoryItem: HistoryItem = {
                id: Date.now(),
                image: base64Image,
                result: result,
            };
            setHistory(prev => [newHistoryItem, ...prev]);

        } catch (err) {
            setError(err instanceof Error ? err.message : 'An unknown error occurred');
        } finally {
            setIsLoading(false);
        }
    }, [profile]);
    
     const handleUpdateHistoryItem = (updatedItem: HistoryItem) => {
        setHistory(prev => prev.map(item => item.id === updatedItem.id ? updatedItem : item));
        setSelectedHistoryItem(updatedItem); // Keep modal open with updated info
    };

    const handleDeleteRequest = (id: number) => {
        setItemToDelete(id);
    };

    const handleConfirmDelete = () => {
        if (itemToDelete === null) return;
        setHistory(prev => prev.filter(item => item.id !== itemToDelete));
        setItemToDelete(null);
    };

    const handleCancelDelete = () => {
        setItemToDelete(null);
    };

    const renderContent = () => {
        if (analysisResult && scannedImage) {
            return (
                <div className="w-full max-w-lg mx-auto p-4 md:p-0">
                    <ResultDisplay result={analysisResult} image={scannedImage} />
                     <button onClick={() => setAnalysisResult(null)} className="mt-6 w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors">
                        Scan Another
                    </button>
                </div>
            );
        }

        if (isLoading) {
            return (
                <div className="text-center p-6 bg-white dark:bg-gray-800 rounded-2xl shadow-lg">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Analyzing...</h2>
                    <p className="text-gray-600 dark:text-gray-300">This may take a moment.</p>
                </div>
            );
        }
        if (error) {
            return (
                 <div className="w-full max-w-lg mx-auto p-6 bg-red-50 dark:bg-red-900/50 rounded-2xl shadow-lg text-center">
                    <ExclamationTriangleIcon className="w-12 h-12 text-red-500 mx-auto mb-4" />
                    <h2 className="text-xl font-semibold text-red-800 dark:text-red-200">Analysis Failed</h2>
                    <p className="text-red-600 dark:text-red-300 mb-6">{error}</p>
                    <button onClick={() => setError(null)} className="px-6 py-2 border border-transparent rounded-md shadow-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors">
                        Try Again
                    </button>
                </div>
            );
        }

        switch (view) {
            case 'profile':
                return <UserProfileForm profile={profile} setProfile={setProfile} onSave={handleProfileSave} theme={theme} toggleTheme={toggleTheme} />;
            case 'history':
                return <HistoryDisplay history={history} onSelectItem={setSelectedHistoryItem} onDeleteItem={handleDeleteRequest} onBack={() => setView('scanner')} />;
            case 'scanner':
            default:
                return <ScannerView onScan={handleScan} setView={setView} />;
        }
    };
    
    const showHeader = !analysisResult && !isLoading && !error;
    
    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 font-sans">
            <main className="flex flex-col items-center justify-center min-h-screen p-4">
                {showHeader && (
                     <header className="w-full max-w-lg mx-auto mb-6 flex justify-between items-center">
                        <h1 className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">NutriScan AI</h1>
                        <nav className="flex items-center gap-2">
                             <button
                                onClick={() => setView('scanner')}
                                className={`p-2 rounded-full ${view === 'scanner' ? 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                                aria-label="Scanner"
                            >
                                <CameraIcon className="w-6 h-6" />
                            </button>
                            <button
                                onClick={() => setView('history')}
                                className={`p-2 rounded-full ${view === 'history' ? 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                                aria-label="History"
                            >
                                <HistoryIcon className="w-6 h-6" />
                            </button>
                             <button
                                onClick={() => setView('profile')}
                                className={`p-2 rounded-full ${view === 'profile' ? 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                                aria-label="Profile"
                            >
                                <ProfileIcon className="w-6 h-6" />
                            </button>
                        </nav>
                    </header>
                )}
                {renderContent()}
                {selectedHistoryItem && (
                    <HistoryDetailModal 
                        item={selectedHistoryItem} 
                        onClose={() => setSelectedHistoryItem(null)}
                        onUpdateItem={handleUpdateHistoryItem}
                    />
                )}
                {itemToDelete !== null && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 max-w-sm w-full text-center">
                            <ExclamationTriangleIcon className="w-12 h-12 text-red-500 mx-auto mb-4" />
                            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Are you sure?</h2>
                            <p className="text-gray-600 dark:text-gray-300 my-4">This will permanently delete this item from your scan history.</p>
                            <div className="flex justify-center gap-4">
                                <button onClick={handleCancelDelete} className="px-6 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                                    Cancel
                                </button>
                                <button onClick={handleConfirmDelete} className="px-6 py-2 border border-transparent rounded-md shadow-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500">
                                    Delete
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}