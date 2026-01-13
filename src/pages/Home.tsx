import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import {
  Home as HomeIcon,
  PlusCircle,
  History,
  Settings,
  Loader2,
  Send,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  Apple,
  Activity,
  Target,
  Calendar,
  User
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { cn } from '@/lib/utils'

// Agent ID from test response
const AGENT_ID = "6965e80ac831c63e265e0bdb"

// TypeScript interfaces matching ACTUAL test response structure
interface Macros {
  protein_g: number
  carbs_g: number
  fats_g: number
}

interface Micronutrients {
  fiber_g: number
  sodium_mg: number
  sugar_g: number
}

interface FoodItem {
  name: string
  portion: string
  calories: number
  macros: Macros
  micronutrients: Micronutrients
}

interface MealLog {
  food_items: FoodItem[]
  total_calories: number
  total_macros: Macros
}

interface DailyProgress {
  calories_consumed: number
  calories_goal: number
  progress_percentage: number
  macros_consumed: Macros
}

interface NutritionResult {
  meal_log: MealLog
  daily_progress: DailyProgress
  insights: string[]
  suggestions: string[]
}

interface StoredMeal {
  id: string
  timestamp: string
  time: string
  message: string
  result: NutritionResult
}

interface UserSettings {
  calorieGoal: number
  proteinGoal: number
  carbsGoal: number
  fatsGoal: number
  weight: number
  height: number
  activityLevel: string
}

// Bottom Navigation Component
function BottomNav({ activeTab, setActiveTab }: { activeTab: string; setActiveTab: (tab: string) => void }) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: HomeIcon },
    { id: 'log', label: 'Log', icon: PlusCircle },
    { id: 'history', label: 'History', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings }
  ]

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
      <div className="max-w-md mx-auto flex justify-around items-center h-16">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = activeTab === item.id
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                "flex flex-col items-center justify-center flex-1 h-full transition-colors",
                isActive ? "text-green-600" : "text-gray-500"
              )}
            >
              <Icon className={cn("h-6 w-6 mb-1", isActive && "text-green-600")} />
              <span className="text-xs font-medium">{item.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Circular Progress Ring Component
function CalorieRing({ consumed, goal }: { consumed: number; goal: number }) {
  const percentage = Math.min((consumed / goal) * 100, 100)
  const radius = 80
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (percentage / 100) * circumference

  return (
    <div className="relative w-48 h-48">
      <svg className="transform -rotate-90 w-48 h-48">
        {/* Background circle */}
        <circle
          cx="96"
          cy="96"
          r={radius}
          stroke="#e5e7eb"
          strokeWidth="12"
          fill="none"
        />
        {/* Progress circle */}
        <circle
          cx="96"
          cy="96"
          r={radius}
          stroke="url(#gradient)"
          strokeWidth="12"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-gray-900">{consumed}</span>
        <span className="text-sm text-gray-500">/ {goal} kcal</span>
        <span className="text-xs text-gray-400 mt-1">{Math.round(percentage)}%</span>
      </div>
    </div>
  )
}

// Macro Card Component
function MacroCard({ label, value, goal, unit, color }: { label: string; value: number; goal: number; unit: string; color: string }) {
  const percentage = Math.min((value / goal) * 100, 100)

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-2">
          <span className="text-sm font-medium text-gray-600">{label}</span>
          <span className="text-xs text-gray-400">{goal}{unit}</span>
        </div>
        <div className="text-2xl font-bold text-gray-900 mb-2">
          {value}<span className="text-sm text-gray-500">{unit}</span>
        </div>
        <Progress value={percentage} className="h-2" />
      </CardContent>
    </Card>
  )
}

// Meal Item Component
function MealItemCard({ meal, onExpand }: { meal: StoredMeal; onExpand: () => void }) {
  const [expanded, setExpanded] = useState(false)

  const toggleExpand = () => {
    setExpanded(!expanded)
    if (!expanded) onExpand()
  }

  return (
    <Card className="mb-3">
      <CardHeader
        className="cursor-pointer hover:bg-gray-50 transition-colors p-4"
        onClick={toggleExpand}
      >
        <div className="flex justify-between items-center">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Apple className="h-4 w-4 text-green-600" />
              <CardTitle className="text-base">{meal.time}</CardTitle>
            </div>
            <CardDescription className="text-sm">{meal.message}</CardDescription>
          </div>
          <div className="text-right ml-4">
            <div className="font-bold text-lg text-gray-900">{meal.result.meal_log.total_calories}</div>
            <div className="text-xs text-gray-500">kcal</div>
          </div>
          {expanded ? <ChevronUp className="h-5 w-5 ml-2 text-gray-400" /> : <ChevronDown className="h-5 w-5 ml-2 text-gray-400" />}
        </div>
      </CardHeader>
      {expanded && (
        <CardContent className="pt-0 pb-4 px-4">
          <Separator className="mb-3" />
          <div className="space-y-3">
            {meal.result.meal_log.food_items.map((item, idx) => (
              <div key={idx} className="flex justify-between items-start text-sm">
                <div className="flex-1">
                  <div className="font-medium text-gray-900">{item.name}</div>
                  <div className="text-xs text-gray-500">{item.portion}</div>
                  <div className="text-xs text-gray-600 mt-1">
                    P: {item.macros.protein_g}g • C: {item.macros.carbs_g}g • F: {item.macros.fats_g}g
                  </div>
                </div>
                <div className="font-semibold text-gray-900">{item.calories} kcal</div>
              </div>
            ))}
            <Separator className="my-2" />
            <div className="flex justify-between text-sm font-semibold">
              <span className="text-gray-700">Total Macros</span>
              <span className="text-gray-900">
                P: {meal.result.meal_log.total_macros.protein_g}g •
                C: {meal.result.meal_log.total_macros.carbs_g}g •
                F: {meal.result.meal_log.total_macros.fats_g}g
              </span>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  )
}

export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [chatInput, setChatInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState<NormalizedAgentResponse | null>(null)
  const [meals, setMeals] = useState<StoredMeal[]>([])
  const [settings, setSettings] = useState<UserSettings>({
    calorieGoal: 2000,
    proteinGoal: 150,
    carbsGoal: 250,
    fatsGoal: 65,
    weight: 70,
    height: 170,
    activityLevel: 'moderate'
  })
  const [selectedHistoryTab, setSelectedHistoryTab] = useState('daily')

  // Load meals from localStorage on mount
  useEffect(() => {
    const storedMeals = localStorage.getItem('calorietrack_meals')
    const storedSettings = localStorage.getItem('calorietrack_settings')

    if (storedMeals) {
      try {
        setMeals(JSON.parse(storedMeals))
      } catch (e) {
        console.error('Failed to load meals:', e)
      }
    }

    if (storedSettings) {
      try {
        setSettings(JSON.parse(storedSettings))
      } catch (e) {
        console.error('Failed to load settings:', e)
      }
    }
  }, [])

  // Save settings to localStorage
  const saveSettings = (newSettings: UserSettings) => {
    setSettings(newSettings)
    localStorage.setItem('calorietrack_settings', JSON.stringify(newSettings))
  }

  // Calculate today's totals
  const getTodayTotals = () => {
    const today = new Date().toDateString()
    const todayMeals = meals.filter(m => new Date(m.timestamp).toDateString() === today)

    let totalCalories = 0
    let totalProtein = 0
    let totalCarbs = 0
    let totalFats = 0

    todayMeals.forEach(meal => {
      totalCalories += meal.result.meal_log.total_calories
      totalProtein += meal.result.meal_log.total_macros.protein_g
      totalCarbs += meal.result.meal_log.total_macros.carbs_g
      totalFats += meal.result.meal_log.total_macros.fats_g
    })

    return { totalCalories, totalProtein, totalCarbs, totalFats, todayMeals }
  }

  const { totalCalories, totalProtein, totalCarbs, totalFats, todayMeals } = getTodayTotals()

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!chatInput.trim() || loading) return

    const messageToSend = chatInput
    setChatInput('')
    setLoading(true)
    setResponse(null)

    try {
      const result = await callAIAgent(messageToSend, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        setResponse(result.response)

        // Store the meal in history
        const nutritionResult = result.response.result as NutritionResult
        const now = new Date()
        const newMeal: StoredMeal = {
          id: `${now.getTime()}`,
          timestamp: now.toISOString(),
          time: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          message: messageToSend,
          result: nutritionResult
        }

        const updatedMeals = [newMeal, ...meals]
        setMeals(updatedMeals)
        localStorage.setItem('calorietrack_meals', JSON.stringify(updatedMeals))
      } else {
        setResponse(result.response)
      }
    } catch (error) {
      console.error('Chat error:', error)
    } finally {
      setLoading(false)
    }
  }

  // Dashboard Screen
  const DashboardScreen = () => (
    <div className="flex-1 overflow-y-auto pb-20">
      <div className="max-w-md mx-auto p-4 space-y-4">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">CalorieTrack</h1>
          <p className="text-sm text-gray-500">Track your nutrition journey</p>
        </div>

        {/* Calorie Progress Ring */}
        <div className="flex justify-center mb-6">
          <CalorieRing consumed={totalCalories} goal={settings.calorieGoal} />
        </div>

        {/* Macro Cards */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <MacroCard
            label="Protein"
            value={totalProtein}
            goal={settings.proteinGoal}
            unit="g"
            color="blue"
          />
          <MacroCard
            label="Carbs"
            value={totalCarbs}
            goal={settings.carbsGoal}
            unit="g"
            color="orange"
          />
          <MacroCard
            label="Fat"
            value={totalFats}
            goal={settings.fatsGoal}
            unit="g"
            color="purple"
          />
        </div>

        {/* Today's Meals */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-gray-900">Today's Meals</h2>
            <Badge variant="secondary">{todayMeals.length} meals</Badge>
          </div>

          {todayMeals.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Apple className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 text-sm">No meals logged yet today</p>
                <p className="text-gray-400 text-xs mt-1">Use the chat below to log your meals</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {todayMeals.map(meal => (
                <MealItemCard key={meal.id} meal={meal} onExpand={() => {}} />
              ))}
            </div>
          )}
        </div>

        {/* Quick Log Chat Input */}
        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardContent className="p-4">
            <form onSubmit={handleChatSubmit} className="space-y-3">
              <Label className="text-sm font-medium text-gray-700">Quick Log</Label>
              <div className="flex gap-2">
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="What did you eat? (e.g., 2 eggs and toast)"
                  className="flex-1 bg-white"
                  disabled={loading}
                />
                <Button type="submit" disabled={loading} className="bg-green-600 hover:bg-green-700">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )

  // Log (Quick Entry) Screen
  const LogScreen = () => (
    <div className="flex-1 overflow-y-auto pb-20">
      <div className="max-w-md mx-auto p-4 space-y-4">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">Log Meal</h1>
          <p className="text-sm text-gray-500">Describe what you ate</p>
        </div>

        {/* Chat Input */}
        <Card>
          <CardContent className="p-4">
            <form onSubmit={handleChatSubmit} className="space-y-3">
              <Label className="text-sm font-medium text-gray-700">Meal Description</Label>
              <Input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="E.g., oatmeal with banana and almonds, coffee with milk"
                disabled={loading}
                className="w-full"
              />
              <Button type="submit" disabled={loading} className="w-full bg-green-600 hover:bg-green-700">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Log Meal
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Response Display */}
        {response && response.status === 'success' && (
          <div className="space-y-4">
            {/* Success Message */}
            <Card className="bg-green-50 border-green-200">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-green-700">
                  <Activity className="h-5 w-5" />
                  <span className="font-medium">Meal logged successfully!</span>
                </div>
              </CardContent>
            </Card>

            {/* Nutrition Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Nutrition Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {(response.result as NutritionResult).meal_log.food_items.map((item, idx) => (
                  <div key={idx}>
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex-1">
                        <div className="font-semibold text-gray-900">{item.name}</div>
                        <div className="text-sm text-gray-600">{item.portion}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-lg text-green-600">{item.calories} kcal</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <div className="bg-blue-50 rounded p-2 text-center">
                        <div className="text-xs text-gray-600">Protein</div>
                        <div className="font-semibold text-blue-700">{item.macros.protein_g}g</div>
                      </div>
                      <div className="bg-orange-50 rounded p-2 text-center">
                        <div className="text-xs text-gray-600">Carbs</div>
                        <div className="font-semibold text-orange-700">{item.macros.carbs_g}g</div>
                      </div>
                      <div className="bg-purple-50 rounded p-2 text-center">
                        <div className="text-xs text-gray-600">Fat</div>
                        <div className="font-semibold text-purple-700">{item.macros.fats_g}g</div>
                      </div>
                    </div>
                    {idx < (response.result as NutritionResult).meal_log.food_items.length - 1 && (
                      <Separator className="mt-4" />
                    )}
                  </div>
                ))}

                <Separator className="my-4" />

                <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-gray-900">Total</span>
                    <span className="text-2xl font-bold text-green-700">
                      {(response.result as NutritionResult).meal_log.total_calories} kcal
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-3 text-sm">
                    <div className="text-center">
                      <div className="text-xs text-gray-600">Protein</div>
                      <div className="font-semibold text-gray-900">
                        {(response.result as NutritionResult).meal_log.total_macros.protein_g}g
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-600">Carbs</div>
                      <div className="font-semibold text-gray-900">
                        {(response.result as NutritionResult).meal_log.total_macros.carbs_g}g
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-600">Fat</div>
                      <div className="font-semibold text-gray-900">
                        {(response.result as NutritionResult).meal_log.total_macros.fats_g}g
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Insights */}
            {(response.result as NutritionResult).insights && (response.result as NutritionResult).insights.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-blue-600" />
                    Insights
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {(response.result as NutritionResult).insights.map((insight, idx) => (
                      <li key={idx} className="text-sm text-gray-700 flex gap-2">
                        <span className="text-blue-600">•</span>
                        <span>{insight}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* Suggestions */}
            {(response.result as NutritionResult).suggestions && (response.result as NutritionResult).suggestions.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Target className="h-5 w-5 text-green-600" />
                    Suggestions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {(response.result as NutritionResult).suggestions.map((suggestion, idx) => (
                      <li key={idx} className="text-sm text-gray-700 flex gap-2">
                        <span className="text-green-600">•</span>
                        <span>{suggestion}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {response && response.status === 'error' && (
          <Card className="bg-red-50 border-red-200">
            <CardContent className="p-4">
              <div className="text-red-700">
                <p className="font-medium">Error</p>
                <p className="text-sm mt-1">{response.message || 'Failed to analyze meal'}</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )

  // History Screen
  const HistoryScreen = () => {
    const today = new Date().toDateString()
    const todayMealsHistory = meals.filter(m => new Date(m.timestamp).toDateString() === today)

    // Group by week (last 7 days)
    const weekMeals = meals.filter(m => {
      const mealDate = new Date(m.timestamp)
      const weekAgo = new Date()
      weekAgo.setDate(weekAgo.getDate() - 7)
      return mealDate >= weekAgo
    })

    // Group by month (last 30 days)
    const monthMeals = meals.filter(m => {
      const mealDate = new Date(m.timestamp)
      const monthAgo = new Date()
      monthAgo.setDate(monthAgo.getDate() - 30)
      return mealDate >= monthAgo
    })

    const calculateTotals = (mealsList: StoredMeal[]) => {
      return mealsList.reduce((acc, meal) => {
        acc.calories += meal.result.meal_log.total_calories
        acc.protein += meal.result.meal_log.total_macros.protein_g
        acc.carbs += meal.result.meal_log.total_macros.carbs_g
        acc.fats += meal.result.meal_log.total_macros.fats_g
        return acc
      }, { calories: 0, protein: 0, carbs: 0, fats: 0 })
    }

    return (
      <div className="flex-1 overflow-y-auto pb-20">
        <div className="max-w-md mx-auto p-4 space-y-4">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-1">History</h1>
            <p className="text-sm text-gray-500">View your nutrition journey</p>
          </div>

          <Tabs value={selectedHistoryTab} onValueChange={setSelectedHistoryTab}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="daily">Daily</TabsTrigger>
              <TabsTrigger value="weekly">Weekly</TabsTrigger>
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
            </TabsList>

            <TabsContent value="daily" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-green-600" />
                    Today's Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-700">
                        {calculateTotals(todayMealsHistory).calories}
                      </div>
                      <div className="text-xs text-gray-600">Calories</div>
                    </div>
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-700">
                        {calculateTotals(todayMealsHistory).protein}g
                      </div>
                      <div className="text-xs text-gray-600">Protein</div>
                    </div>
                    <div className="text-center p-3 bg-orange-50 rounded-lg">
                      <div className="text-2xl font-bold text-orange-700">
                        {calculateTotals(todayMealsHistory).carbs}g
                      </div>
                      <div className="text-xs text-gray-600">Carbs</div>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded-lg">
                      <div className="text-2xl font-bold text-purple-700">
                        {calculateTotals(todayMealsHistory).fats}g
                      </div>
                      <div className="text-xs text-gray-600">Fat</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div>
                <h3 className="font-semibold text-gray-900 mb-3">Meals ({todayMealsHistory.length})</h3>
                {todayMealsHistory.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center">
                      <Apple className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500 text-sm">No meals logged today</p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {todayMealsHistory.map(meal => (
                      <MealItemCard key={meal.id} meal={meal} onExpand={() => {}} />
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="weekly" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Last 7 Days</CardTitle>
                  <CardDescription>{weekMeals.length} meals logged</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-700">
                        {Math.round(calculateTotals(weekMeals).calories / 7)}
                      </div>
                      <div className="text-xs text-gray-600">Avg Calories/Day</div>
                    </div>
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-700">
                        {Math.round(calculateTotals(weekMeals).protein / 7)}g
                      </div>
                      <div className="text-xs text-gray-600">Avg Protein/Day</div>
                    </div>
                    <div className="text-center p-3 bg-orange-50 rounded-lg">
                      <div className="text-2xl font-bold text-orange-700">
                        {Math.round(calculateTotals(weekMeals).carbs / 7)}g
                      </div>
                      <div className="text-xs text-gray-600">Avg Carbs/Day</div>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded-lg">
                      <div className="text-2xl font-bold text-purple-700">
                        {Math.round(calculateTotals(weekMeals).fats / 7)}g
                      </div>
                      <div className="text-xs text-gray-600">Avg Fat/Day</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-3">
                {weekMeals.slice(0, 10).map(meal => (
                  <MealItemCard key={meal.id} meal={meal} onExpand={() => {}} />
                ))}
              </div>
            </TabsContent>

            <TabsContent value="monthly" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Last 30 Days</CardTitle>
                  <CardDescription>{monthMeals.length} meals logged</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-700">
                        {Math.round(calculateTotals(monthMeals).calories / 30)}
                      </div>
                      <div className="text-xs text-gray-600">Avg Calories/Day</div>
                    </div>
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-700">
                        {Math.round(calculateTotals(monthMeals).protein / 30)}g
                      </div>
                      <div className="text-xs text-gray-600">Avg Protein/Day</div>
                    </div>
                    <div className="text-center p-3 bg-orange-50 rounded-lg">
                      <div className="text-2xl font-bold text-orange-700">
                        {Math.round(calculateTotals(monthMeals).carbs / 30)}g
                      </div>
                      <div className="text-xs text-gray-600">Avg Carbs/Day</div>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded-lg">
                      <div className="text-2xl font-bold text-purple-700">
                        {Math.round(calculateTotals(monthMeals).fats / 30)}g
                      </div>
                      <div className="text-xs text-gray-600">Avg Fat/Day</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-3">
                {monthMeals.slice(0, 10).map(meal => (
                  <MealItemCard key={meal.id} meal={meal} onExpand={() => {}} />
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    )
  }

  // Settings Screen
  const SettingsScreen = () => (
    <div className="flex-1 overflow-y-auto pb-20">
      <div className="max-w-md mx-auto p-4 space-y-4">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">Settings</h1>
          <p className="text-sm text-gray-500">Customize your goals</p>
        </div>

        {/* Daily Calorie Goal */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Target className="h-5 w-5 text-green-600" />
              Daily Calorie Target
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-sm text-gray-600">Calories per day</Label>
              <div className="flex items-center gap-4 mt-2">
                <Slider
                  value={[settings.calorieGoal]}
                  onValueChange={(values) => saveSettings({ ...settings, calorieGoal: values[0] })}
                  min={1200}
                  max={4000}
                  step={50}
                  className="flex-1"
                />
                <Input
                  type="number"
                  value={settings.calorieGoal}
                  onChange={(e) => saveSettings({ ...settings, calorieGoal: parseInt(e.target.value) || 2000 })}
                  className="w-24"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Macro Goals */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Activity className="h-5 w-5 text-blue-600" />
              Macro Targets
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-sm text-gray-600">Protein (g/day)</Label>
              <div className="flex items-center gap-4 mt-2">
                <Slider
                  value={[settings.proteinGoal]}
                  onValueChange={(values) => saveSettings({ ...settings, proteinGoal: values[0] })}
                  min={50}
                  max={300}
                  step={5}
                  className="flex-1"
                />
                <Input
                  type="number"
                  value={settings.proteinGoal}
                  onChange={(e) => saveSettings({ ...settings, proteinGoal: parseInt(e.target.value) || 150 })}
                  className="w-24"
                />
              </div>
            </div>

            <div>
              <Label className="text-sm text-gray-600">Carbs (g/day)</Label>
              <div className="flex items-center gap-4 mt-2">
                <Slider
                  value={[settings.carbsGoal]}
                  onValueChange={(values) => saveSettings({ ...settings, carbsGoal: values[0] })}
                  min={50}
                  max={500}
                  step={10}
                  className="flex-1"
                />
                <Input
                  type="number"
                  value={settings.carbsGoal}
                  onChange={(e) => saveSettings({ ...settings, carbsGoal: parseInt(e.target.value) || 250 })}
                  className="w-24"
                />
              </div>
            </div>

            <div>
              <Label className="text-sm text-gray-600">Fat (g/day)</Label>
              <div className="flex items-center gap-4 mt-2">
                <Slider
                  value={[settings.fatsGoal]}
                  onValueChange={(values) => saveSettings({ ...settings, fatsGoal: values[0] })}
                  min={20}
                  max={150}
                  step={5}
                  className="flex-1"
                />
                <Input
                  type="number"
                  value={settings.fatsGoal}
                  onChange={(e) => saveSettings({ ...settings, fatsGoal: parseInt(e.target.value) || 65 })}
                  className="w-24"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Personal Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="h-5 w-5 text-purple-600" />
              Personal Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-sm text-gray-600">Weight (kg)</Label>
              <Input
                type="number"
                value={settings.weight}
                onChange={(e) => saveSettings({ ...settings, weight: parseInt(e.target.value) || 70 })}
                className="mt-2"
              />
            </div>

            <div>
              <Label className="text-sm text-gray-600">Height (cm)</Label>
              <Input
                type="number"
                value={settings.height}
                onChange={(e) => saveSettings({ ...settings, height: parseInt(e.target.value) || 170 })}
                className="mt-2"
              />
            </div>

            <div>
              <Label className="text-sm text-gray-600">Activity Level</Label>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {['light', 'moderate', 'active'].map((level) => (
                  <Button
                    key={level}
                    variant={settings.activityLevel === level ? 'default' : 'outline'}
                    onClick={() => saveSettings({ ...settings, activityLevel: level })}
                    className={cn(
                      'capitalize',
                      settings.activityLevel === level && 'bg-green-600 hover:bg-green-700'
                    )}
                  >
                    {level}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Clear Data */}
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="text-lg text-red-600">Danger Zone</CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              className="w-full border-red-300 text-red-600 hover:bg-red-50"
              onClick={() => {
                if (confirm('Are you sure you want to clear all meal history? This cannot be undone.')) {
                  setMeals([])
                  localStorage.removeItem('calorietrack_meals')
                }
              }}
            >
              Clear All Meal History
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )

  return (
    <div className="h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex flex-col">
      {activeTab === 'dashboard' && <DashboardScreen />}
      {activeTab === 'log' && <LogScreen />}
      {activeTab === 'history' && <HistoryScreen />}
      {activeTab === 'settings' && <SettingsScreen />}

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  )
}
