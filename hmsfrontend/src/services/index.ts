import api from "@/lib/api";
import type {
  Application,
  Bill,
  Complaint,
  DashboardSummary,
  MaintenanceRequest,
  Notification,
  Payment,
  PaymentInput,
  PublicRoom,
  Room,
  RoomInput,
  RoomMedia,
  Settings,
  Tenancy,
  User,
} from "@/types";

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const roomService = {
  available: () => data(api.get<PublicRoom[]>("/public/rooms")),
  list: (status?: string) => data(api.get<Room[]>("/rooms", { params: { status } })),
  create: (room: RoomInput) => data(api.post<Room>("/rooms", room)),
  update: (id: number, room: RoomInput) => data(api.patch<Room>(`/rooms/${id}`, room)),
  remove: (id: number) => data(api.delete(`/rooms/${id}`)),
};

const fileUrl = (path: string, media: RoomMedia) =>
  `${api.defaults.baseURL}/${path}/${media.fileName}`;

export const mediaService = {
  publicUrl: (media: RoomMedia) => fileUrl("public/media", media),
  ownerUrl: (media: RoomMedia) => fileUrl("media", media),
  upload: (roomId: number, file: File, onProgress: (percent: number) => void) => {
    const body = new FormData();
    body.append("file", file);
    return data(
      api.post<RoomMedia>(`/rooms/${roomId}/media`, body, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 0,
        onUploadProgress: (e) => onProgress(Math.round((e.progress ?? 0) * 100)),
      })
    );
  },
  remove: (id: number) => data(api.delete(`/media/${id}`)),
};

export const applicationService = {
  list: () => data(api.get<Application[]>("/applications")),
  apply: (body: {
    roomId: number;
    nidNumber: string;
    occupation: string;
    familyMembers: number;
    moveInDate: string;
    message: string;
  }) => data(api.post<Application>("/applications", body)),
  cancel: (id: number) => data(api.patch<Application>(`/applications/${id}/cancel`)),
  approve: (id: number, body: { ownerNote: string; deposit: number; startDate?: string }) =>
    data(api.patch<Application>(`/applications/${id}/approve`, body)),
  reject: (id: number, ownerNote: string) =>
    data(api.patch<Application>(`/applications/${id}/reject`, { ownerNote })),
};

export const tenantService = {
  list: (status?: string) => data(api.get<Tenancy[]>("/tenants", { params: { status } })),
  get: (id: number) => data(api.get<Tenancy>(`/tenants/${id}`)),
  mine: () => data(api.get<{ tenancy: Tenancy | null }>("/tenants/me")).then((r) => r.tenancy),
  assign: (body: {
    roomId: number;
    name: string;
    email: string;
    phone: string;
    nidNumber: string;
    password: string;
    startDate: string;
    deposit: number;
  }) => data(api.post<Tenancy>("/tenants", body)),
  end: (id: number, endDate?: string) =>
    data(api.patch<Tenancy>(`/tenants/${id}/end`, { endDate })),
};

export interface BillInput {
  previousReading?: number;
  currentReading: number;
  unitRate?: number;
  otherCharges: number;
  otherNote: string;
  dueDate?: string;
  rentAmount?: number;
}

export const billService = {
  list: (params?: { month?: string; status?: string }) =>
    data(api.get<Bill[]>("/bills", { params })),
  get: (id: number) => data(api.get<Bill>(`/bills/${id}`)),
  generate: (month: string) => data(api.post<{ created: number }>("/bills/generate", { month })),
  create: (body: BillInput & { tenancyId: number; month: string }) =>
    data(api.post<Bill>("/bills", body)),
  update: (id: number, body: BillInput) => data(api.patch<Bill>(`/bills/${id}`, body)),
  remove: (id: number) => data(api.delete(`/bills/${id}`)),
};

export const paymentService = {
  list: (status?: string) => data(api.get<Payment[]>("/payments", { params: { status } })),
  submit: (body: PaymentInput) => data(api.post<Payment>("/payments", body)),
  record: (body: PaymentInput) => data(api.post<Payment>("/payments/record", body)),
  confirm: (id: number) => data(api.patch<Payment>(`/payments/${id}/confirm`, {})),
  reject: (id: number, note?: string) =>
    data(api.patch<Payment>(`/payments/${id}/reject`, { note })),
};

export const maintenanceService = {
  list: (status?: string) =>
    data(api.get<MaintenanceRequest[]>("/maintenance", { params: { status } })),
  create: (body: {
    title: string;
    description: string;
    category: string;
    priority: string;
  }) => data(api.post<MaintenanceRequest>("/maintenance", body)),
  update: (id: number, body: { status: string; ownerResponse: string }) =>
    data(api.patch<MaintenanceRequest>(`/maintenance/${id}`, body)),
  remove: (id: number) => data(api.delete(`/maintenance/${id}`)),
};

export const complaintService = {
  list: () => data(api.get<Complaint[]>("/complaints")),
  create: (body: { subject: string; details: string }) => data(api.post<Complaint>("/complaints", body)),
  update: (id: number, body: { status: string; reply: string }) =>
    data(api.patch<Complaint>(`/complaints/${id}`, body)),
  remove: (id: number) => data(api.delete(`/complaints/${id}`)),
};

export const notificationService = {
  list: () => data(api.get<{ unread: number; items: Notification[] }>("/notifications")),
  read: (id: number) => data(api.post(`/notifications/${id}/read`)),
  readAll: () => data(api.post("/notifications/read")),
};

export const settingsService = {
  property: () => data(api.get<Pick<Settings, "propertyName" | "propertyAddress" | "ownerPhone">>("/property")),
  get: () => data(api.get<Settings>("/settings")),
  update: (body: Settings) => data(api.put<Settings>("/settings", body)),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    data(api.post("/auth/change-password", body)),
};

export interface ProfileInput {
  name: string;
  phone: string;
  address: string;
  /** Owner and admin only. */
  username?: string;
  email?: string;
}

const savedUser = (p: Promise<{ data: { user: User } }>) => data(p).then((r) => r.user);

export const profileService = {
  update: (body: ProfileInput) => savedUser(api.patch("/profile", body)),
  pictureUrl: (fileName: string) => `${api.defaults.baseURL}/pictures/${fileName}`,
  uploadPicture: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return savedUser(
      api.post("/profile/picture", body, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
      })
    );
  },
  removePicture: () => savedUser(api.delete("/profile/picture")),
};

export interface UserInput {
  name: string;
  username: string;
  email: string;
  phone: string;
}

export const userService = {
  list: () => data(api.get<User[]>("/users")),
  update: (id: number, body: UserInput) => data(api.patch<User>(`/users/${id}`, body)),
  setBlocked: (id: number, blocked: boolean) =>
    data(api.patch<User>(`/users/${id}/blocked`, { blocked })),
  resetPassword: (id: number, password: string) =>
    data(api.post(`/users/${id}/reset-password`, { password })),
};

export const dashboardService = {
  summary: () => data(api.get<DashboardSummary>("/dashboard")),
};
