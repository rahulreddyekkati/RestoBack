import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface User {
    id: string;
    name: string;
    email: string;
}

interface Restaurant {
    id: string;
    name: string;
    slug: string;
}

interface AuthContextType {
    user: User | null;
    restaurant: Restaurant | null;
    login: (email: string, password: string) => Promise<void>;
    logout: () => void;
    isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [restaurant, setRestaurant] = useState<Restaurant | null>(null);

    useEffect(() => {
        // Load auth data from localStorage on mount
        const storedUser = localStorage.getItem('user');
        const storedRestaurant = localStorage.getItem('restaurant');

        if (storedUser && storedRestaurant) {
            setUser(JSON.parse(storedUser));
            setRestaurant(JSON.parse(storedRestaurant));
        }
    }, []);

    const login = async (email: string, password: string) => {
        const response = await fetch('http://localhost:5001/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Login failed');
        }

        const data = await response.json();
        setUser(data.user);
        setRestaurant(data.restaurant);

        // Store in localStorage
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('restaurant', JSON.stringify(data.restaurant));
    };

    const logout = () => {
        setUser(null);
        setRestaurant(null);
        localStorage.removeItem('user');
        localStorage.removeItem('restaurant');
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                restaurant,
                login,
                logout,
                isAuthenticated: !!user,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
