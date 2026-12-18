
import api from "@/lib/api";
import {
  LoginData,
  RegisterData,
  User,
} from "@/types";

interface AuthResponse {
  user: User;
}

export const authService = {
  async login(data: LoginData): Promise<User> {
    const response = await api.post<AuthResponse>(
      "/auth/login",
      data
    );

    return response.data.user;
  },

  async register(data: RegisterData): Promise<User> {
    const response = await api.post<AuthResponse>(
      "/auth/register",
      data
    );

    return response.data.user;
  },

  async getCurrentUser(): Promise<User> {
    const response = await api.get<AuthResponse>(
      "/auth/me"
    );

    return response.data.user;
  },

  async logout(): Promise<void> {
    await api.post("/auth/logout");
  },
};
