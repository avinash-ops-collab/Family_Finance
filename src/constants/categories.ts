import type {
  BillFrequency,
  ExpensePaymentMethod,
  IncomePaymentMethod,
  NotifyOffset,
  PriorityLevel,
  RepeatFrequency,
} from '../types/finance';

export const DEFAULT_EXPENSE_CATEGORIES: { name: string; color: string; subcategories: string[] }[] = [
  { name: 'Groceries', color: '#0F766E', subcategories: ['Staples & Grains', 'Cooking Oil & Spices', 'Packaged Foods'] },
  { name: 'Vegetables and Fruits', color: '#16A34A', subcategories: ['Fresh Vegetables', 'Seasonal Fruits', 'Herbs'] },
  { name: 'Milk and Dairy', color: '#0284C7', subcategories: ['Milk', 'Curd & Paneer', 'Ghee & Butter'] },
  { name: 'Household Items', color: '#0D9488', subcategories: ['Cleaning Supplies', 'Kitchen Utilities', 'Toiletries'] },
  { name: 'Electricity', color: '#D97706', subcategories: ['Monthly Bill', 'Inverter/Backup'] },
  { name: 'Water', color: '#0EA5E9', subcategories: ['Municipal Water', 'Drinking Water Cans'] },
  { name: 'Gas', color: '#EA580C', subcategories: ['LPG Cylinder', 'Piped Gas'] },
  { name: 'Mobile and Internet', color: '#2563EB', subcategories: ['Broadband Wi-Fi', 'Mobile Recharge', 'DTH / Fiber'] },
  { name: 'Rent', color: '#4F46E5', subcategories: ['House Rent', 'Society Maintenance'] },
  { name: 'School Fees', color: '#7C3AED', subcategories: ['Tuition Fees', 'Bus Fees', 'Exam Fees'] },
  { name: 'Education', color: '#6D28D9', subcategories: ['Books & Stationery', 'Coaching', 'Online Courses'] },
  { name: 'Medical and Healthcare', color: '#DC2626', subcategories: ['Doctor Consultation', 'Diagnostics & Lab', 'Dental'] },
  { name: 'Medicines', color: '#E11D48', subcategories: ['Prescription', 'First Aid', 'Vitamins'] },
  { name: 'Transportation', color: '#0369A1', subcategories: ['Auto & Cab', 'Metro / Bus', 'Train'] },
  { name: 'Petrol and Diesel', color: '#B45309', subcategories: ['Two-Wheeler Fuel', 'Car Fuel'] },
  { name: 'Vehicle Maintenance', color: '#64748B', subcategories: ['Servicing', 'Repairs & Tyres', 'Washing'] },
  { name: 'Clothing', color: '#9333EA', subcategories: ['Daily Wear', 'Festive Wear', 'School Uniform'] },
  { name: 'Shopping', color: '#C026D3', subcategories: ['Appliances', 'Footwear', 'Online Orders'] },
  { name: 'Eating Out', color: '#F59E0B', subcategories: ['Restaurants', 'Snacks & Tea', 'Food Delivery'] },
  { name: 'Entertainment', color: '#EC4899', subcategories: ['Movies', 'Streaming', 'Outings'] },
  { name: 'Travel', color: '#14B8A6', subcategories: ['Family Trip', 'Hotel Stay', 'Tickets'] },
  { name: 'EMI and Loans', color: '#991B1B', subcategories: ['Home Loan EMI', 'Vehicle EMI', 'Personal Loan'] },
  { name: 'Insurance', color: '#1D4ED8', subcategories: ['Health Insurance', 'Term Life', 'Vehicle Insurance'] },
  { name: 'Personal Expenses', color: '#475569', subcategories: ['Salon & Grooming', 'Fitness', 'Pocket Allowance'] },
  { name: 'Gifts', color: '#DB2777', subcategories: ['Birthday Gifts', 'Wedding / Shagun', 'Festivals'] },
  { name: 'Religious Expenses', color: '#CA8A04', subcategories: ['Pooja Items', 'Donations', 'Temple Visit'] },
  { name: 'Home Maintenance', color: '#57534E', subcategories: ['Plumbing', 'Electrical Repair', 'Appliance Service'] },
  { name: 'Miscellaneous', color: '#6B7280', subcategories: ['General', 'Uncategorized'] },
];

export const INCOME_CATEGORIES: string[] = [
  'Salary',
  'Business Income',
  'Freelance Income',
  'Rental Income',
  'Bonus',
  'Interest',
  'Investment Returns',
  'Gift Received',
  'Other',
];

export const INCOME_PAYMENT_METHODS: IncomePaymentMethod[] = [
  'Bank Transfer',
  'UPI',
  'Cash',
  'Cheque',
  'Other',
];

export const EXPENSE_PAYMENT_METHODS: ExpensePaymentMethod[] = [
  'UPI',
  'Cash',
  'Debit Card',
  'Credit Card',
  'Bank Transfer',
  'Net Banking',
  'Other',
];

export const BILL_CATEGORIES: string[] = [
  'Electricity',
  'Water',
  'Gas',
  'Mobile',
  'Internet',
  'Rent',
  'School Fees',
  'EMI',
  'Insurance',
  'Credit Card',
  'Subscription',
  'Other',
];

export const REMINDER_CATEGORIES: string[] = [
  'Shopping',
  'Bill Payment',
  'School Fees',
  'Medical',
  'Medicines',
  'Family Events',
  'Birthdays',
  'Household Tasks',
  'Repairs',
  'Vehicle Service',
  'Insurance',
  'EMI',
  'Important Documents',
  'Other',
];

export const SAVINGS_GOAL_CATEGORIES: string[] = [
  'Emergency Fund',
  'House',
  'Car',
  "Children's Education",
  'Holiday',
  'General Savings',
];

export const PRIORITY_LEVELS: PriorityLevel[] = ['Low', 'Medium', 'High', 'Urgent'];

export const BILL_FREQUENCIES: BillFrequency[] = [
  'One-time',
  'Weekly',
  'Monthly',
  'Quarterly',
  'Half-yearly',
  'Yearly',
];

export const REPEAT_FREQUENCIES: RepeatFrequency[] = [
  'Does not repeat',
  'Daily',
  'Weekly',
  'Monthly',
  'Yearly',
  'Custom',
];

export const NOTIFY_OFFSETS: NotifyOffset[] = [
  'At time',
  '15m before',
  '1h before',
  '1d before',
  '3d before',
  'Custom',
];

export const QUICK_EXPENSE_AMOUNTS_INR = [50, 100, 200, 500, 1000];

export const MEMBER_AVATAR_COLORS = [
  '#0F172A',
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#D97706',
  '#DC2626',
  '#16A34A',
];
