"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type TicketStatus = "bekliyor" | "yapildi" | "iptal";
type PaymentType = "nakit" | "kart";

type Ticket = {
  id: string;
  user_id: string;
  customer_name: string;
  phone: string | null;
  work_date: string;
  work_time: string | null;
  total_price: number;
  paid_amount: number;
  payment_type: PaymentType;
  status: TicketStatus;
  note: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
};

type TicketPayment = {
  id: string;
  ticket_id: string;
  user_id: string;
  amount: number;
  payment_type: PaymentType;
  payment_date: string;
  note: string | null;
  created_at: string;
};

type PanelTab = "create" | "tickets";

type StudioSettings = {
  id: string;
  user_id: string;
  studio_name: string | null;
  logo_url: string | null;
  phone: string | null;
  instagram: string | null;
  address: string | null;
  consent_text: string | null;
  print_note: string | null;
  created_at: string;
  updated_at: string;
};

const statusLabels: Record<TicketStatus, string> = {
  bekliyor: "Bekliyor",
  yapildi: "Yapıldı",
  iptal: "İptal",
};

const paymentLabels: Record<PaymentType, string> = {
  nakit: "Nakit",
  kart: "Kart",
};

const weekDayNames = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

export default function PanelPage() {
  const router = useRouter();
  const workDateInputRef = useRef<HTMLInputElement | null>(null);
  const filterStartDateInputRef = useRef<HTMLInputElement | null>(null);
  const filterEndDateInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [addingPayment, setAddingPayment] = useState(false);
  const [updatingPayment, setUpdatingPayment] = useState(false);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [payments, setPayments] = useState<TicketPayment[]>([]);
  const [studioSettings, setStudioSettings] = useState<StudioSettings | null>(null);

  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [workDate, setWorkDate] = useState("");
  const [workTime, setWorkTime] = useState("");
  const [totalPrice, setTotalPrice] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [initialPaymentDate, setInitialPaymentDate] = useState(() =>
    getDateKey(new Date())
  );
  const [paymentType, setPaymentType] = useState<PaymentType>("nakit");
  const [status, setStatus] = useState<TicketStatus>("bekliyor");
  const [note, setNote] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);

  const [selectedDetailTicket, setSelectedDetailTicket] = useState<Ticket | null>(null);

  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);
  const [editCustomerName, setEditCustomerName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editWorkDate, setEditWorkDate] = useState("");
  const [editWorkTime, setEditWorkTime] = useState("");
  const [editTotalPrice, setEditTotalPrice] = useState("");
  const [editPaymentType, setEditPaymentType] = useState<PaymentType>("nakit");
  const [editStatus, setEditStatus] = useState<TicketStatus>("bekliyor");
  const [editNote, setEditNote] = useState("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);

  const [paymentTicketId, setPaymentTicketId] = useState<string | null>(null);
  const [newPaymentAmount, setNewPaymentAmount] = useState("");
  const [newPaymentType, setNewPaymentType] = useState<PaymentType>("nakit");
  const [newPaymentDate, setNewPaymentDate] = useState(() =>
    getDateKey(new Date())
  );
  const [newPaymentNote, setNewPaymentNote] = useState("");

  const [editingPayment, setEditingPayment] = useState<TicketPayment | null>(null);
  const [editPaymentRecordAmount, setEditPaymentRecordAmount] = useState("");
  const [editPaymentRecordType, setEditPaymentRecordType] = useState<PaymentType>("nakit");
  const [editPaymentRecordDate, setEditPaymentRecordDate] = useState(() =>
    getDateKey(new Date())
  );
  const [editPaymentRecordNote, setEditPaymentRecordNote] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | TicketStatus>("all");
  const [filterPaymentType, setFilterPaymentType] = useState<"all" | PaymentType>("all");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");

  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() =>
    getDateKey(new Date())
  );

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsStudioName, setSettingsStudioName] = useState("");
  const [settingsPhone, setSettingsPhone] = useState("");
  const [settingsInstagram, setSettingsInstagram] = useState("");
  const [settingsAddress, setSettingsAddress] = useState("");
  const [settingsConsentText, setSettingsConsentText] = useState("");
  const [settingsPrintNote, setSettingsPrintNote] = useState("");
  const [settingsLogoFile, setSettingsLogoFile] = useState<File | null>(null);

  const [errorMessage, setErrorMessage] = useState("");
  const [activePanelTab, setActivePanelTab] = useState<PanelTab>("create");

  useEffect(() => {
    async function init() {
      const supabase = createClient();

      const { data } = await supabase.auth.getSession();

      if (!data.session?.user) {
        router.replace("/login");
        return;
      }

      setUserId(data.session.user.id);
      setUserEmail(data.session.user.email || "");

      await Promise.all([
        refreshAll(data.session.user.id),
        refreshSettings(data.session.user.id),
      ]);

      setLoading(false);
    }

    init();
  }, [router]);

  const paymentsByTicketId = useMemo(() => {
    return payments.reduce<Record<string, TicketPayment[]>>((acc, payment) => {
      if (!acc[payment.ticket_id]) {
        acc[payment.ticket_id] = [];
      }

      acc[payment.ticket_id].push(payment);

      return acc;
    }, {});
  }, [payments]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const search = searchTerm.trim().toLowerCase();

      const matchesSearch =
        !search ||
        ticket.customer_name.toLowerCase().includes(search) ||
        (ticket.phone || "").toLowerCase().includes(search) ||
        (ticket.note || "").toLowerCase().includes(search);

      const matchesStatus =
        filterStatus === "all" || ticket.status === filterStatus;

      const matchesPaymentType =
        filterPaymentType === "all" || ticket.payment_type === filterPaymentType;

      const matchesStartDate =
        !filterStartDate || ticket.work_date >= filterStartDate;

      const matchesEndDate =
        !filterEndDate || ticket.work_date <= filterEndDate;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPaymentType &&
        matchesStartDate &&
        matchesEndDate
      );
    });
  }, [
    tickets,
    searchTerm,
    filterStatus,
    filterPaymentType,
    filterStartDate,
    filterEndDate,
  ]);

  const summary = useMemo(() => {
    const activeTickets = filteredTickets.filter(
      (ticket) => ticket.status !== "iptal"
    );

    const totalRevenue = activeTickets.reduce(
      (sum, ticket) => sum + Number(ticket.total_price || 0),
      0
    );

    const totalPaid = activeTickets.reduce(
      (sum, ticket) => sum + Number(ticket.paid_amount || 0),
      0
    );

    const waitingCount = filteredTickets.filter(
      (ticket) => ticket.status === "bekliyor"
    ).length;

    const doneCount = filteredTickets.filter(
      (ticket) => ticket.status === "yapildi"
    ).length;

    return {
      totalRevenue,
      totalPaid,
      remaining: totalRevenue - totalPaid,
      waitingCount,
      doneCount,
      totalCount: filteredTickets.length,
    };
  }, [filteredTickets]);

  function formatPrice(value: number) {
    return new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: "TRY",
      maximumFractionDigits: 0,
    }).format(value || 0);
  }

  function formatDate(value: string | null) {
    if (!value) return "-";

    const cleanDate = value.slice(0, 10);
    const date = parseDateKey(cleanDate);

    if (Number.isNaN(date.getTime())) {
      return "-";
    }

    return new Intl.DateTimeFormat("tr-TR").format(date);
  }

  function formatTime(value: string | null) {
    if (!value) return "-";

    return value.slice(0, 5);
  }

  function getDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function parseDateKey(dateKey: string) {
    const cleanDate = dateKey.slice(0, 10);
    const [year, month, day] = cleanDate.split("-").map(Number);

    return new Date(year, month - 1, day);
  }

  function getMonthTitle(date: Date) {
    return new Intl.DateTimeFormat("tr-TR", {
      month: "long",
      year: "numeric",
    }).format(date);
  }

  function getShortDateLabel(dateKey: string) {
    const date = parseDateKey(dateKey);

    return new Intl.DateTimeFormat("tr-TR", {
      day: "2-digit",
      month: "short",
    }).format(date);
  }

  function getWeekdayLabel(dateKey: string) {
    const date = parseDateKey(dateKey);

    return new Intl.DateTimeFormat("tr-TR", {
      weekday: "short",
    }).format(date);
  }

  function getCalendarCells() {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const firstDayMondayIndex = (firstDay.getDay() + 6) % 7;

    const cells: Array<Date | null> = [];

    for (let index = 0; index < firstDayMondayIndex; index++) {
      cells.push(null);
    }

    for (let day = 1; day <= lastDay.getDate(); day++) {
      cells.push(new Date(year, month, day));
    }

    return cells;
  }

  function getTicketsForDate(dateKey: string) {
    return tickets
      .filter((ticket) => ticket.work_date === dateKey)
      .sort((a, b) => {
        const aTime = a.work_time || "99:99";
        const bTime = b.work_time || "99:99";

        return aTime.localeCompare(bTime);
      });
  }

  function getSelectedWeekDateKeys() {
    const selectedDate = parseDateKey(selectedCalendarDate);
    const day = selectedDate.getDay();
    const mondayDiff = day === 0 ? -6 : 1 - day;

    const monday = new Date(selectedDate);
    monday.setDate(selectedDate.getDate() + mondayDiff);

    return Array.from({ length: 7 }).map((_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);

      return getDateKey(date);
    });
  }

  function changeCalendarMonth(amount: number) {
    setCalendarMonth((current) => {
      return new Date(current.getFullYear(), current.getMonth() + amount, 1);
    });
  }

  function goToTicket(ticketId: string) {
    setActivePanelTab("tickets");
    setIsCalendarOpen(false);

    setTimeout(() => {
      const element = document.getElementById(`ticket-${ticketId}`);

      if (element) {
        element.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
    }, 100);
  }

  function clearFilters() {
    setSearchTerm("");
    setFilterStatus("all");
    setFilterPaymentType("all");
    setFilterStartDate("");
    setFilterEndDate("");
  }

  function openTicketDetail(ticket: Ticket) {
    setSelectedDetailTicket(ticket);
    setErrorMessage("");
  }

  function closeTicketDetail() {
    setSelectedDetailTicket(null);
  }

  function printTicketDetail() {
    window.print();
  }

  function openSettings() {
    setIsSettingsOpen(true);
    setErrorMessage("");
  }

  function closeSettings() {
    setIsSettingsOpen(false);
    setSettingsLogoFile(null);
  }

  async function uploadFileToBucket(
    bucketName: string,
    file: File,
    currentUserId: string
  ) {
    const supabase = createClient();

    const fileExtension = file.name.split(".").pop() || "jpg";
    const filePath = `${currentUserId}/${crypto.randomUUID()}.${fileExtension}`;

    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage.from(bucketName).getPublicUrl(filePath);

    return data.publicUrl;
  }

  async function uploadTicketImage(file: File, currentUserId: string) {
    return uploadFileToBucket("ticket-images", file, currentUserId);
  }

  async function uploadStudioLogo(file: File, currentUserId: string) {
    return uploadFileToBucket("studio-assets", file, currentUserId);
  }

  async function refreshAll(currentUserId: string) {
    await Promise.all([
      refreshTickets(currentUserId),
      refreshPayments(currentUserId),
    ]);
  }

  async function refreshTickets(currentUserId: string) {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("tickets")
      .select("*")
      .eq("user_id", currentUserId)
      .order("work_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setTickets((data || []) as Ticket[]);
  }

  async function refreshPayments(currentUserId: string) {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("ticket_payments")
      .select("*")
      .eq("user_id", currentUserId)
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setPayments((data || []) as TicketPayment[]);
  }

  async function refreshSettings(currentUserId: string) {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("studio_settings")
      .select("*")
      .eq("user_id", currentUserId)
      .maybeSingle();

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    if (!data) {
      setStudioSettings(null);
      setSettingsStudioName("");
      setSettingsPhone("");
      setSettingsInstagram("");
      setSettingsAddress("");
      setSettingsConsentText(
        "Müşteri, işlem bilgilerini ve ödeme detaylarını kontrol ettiğini kabul eder."
      );
      setSettingsPrintNote("Teşekkür ederiz.");
      return;
    }

    const settings = data as StudioSettings;

    setStudioSettings(settings);
    setSettingsStudioName(settings.studio_name || "");
    setSettingsPhone(settings.phone || "");
    setSettingsInstagram(settings.instagram || "");
    setSettingsAddress(settings.address || "");
    setSettingsConsentText(settings.consent_text || "");
    setSettingsPrintNote(settings.print_note || "");
  }

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!userId) return;

    setSavingSettings(true);
    setErrorMessage("");

    let nextLogoUrl = studioSettings?.logo_url || null;

    try {
      if (settingsLogoFile) {
        nextLogoUrl = await uploadStudioLogo(settingsLogoFile, userId);
      }
    } catch {
      setErrorMessage("Logo yüklenirken hata oluştu.");
      setSavingSettings(false);
      return;
    }

    const supabase = createClient();

    const { data, error } = await supabase
      .from("studio_settings")
      .upsert(
        {
          user_id: userId,
          studio_name: settingsStudioName.trim() || null,
          logo_url: nextLogoUrl,
          phone: settingsPhone.trim() || null,
          instagram: settingsInstagram.trim() || null,
          address: settingsAddress.trim() || null,
          consent_text: settingsConsentText.trim() || null,
          print_note: settingsPrintNote.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      )
      .select("*")
      .single();

    if (error || !data) {
      setErrorMessage(error?.message || "Ayarlar kaydedilemedi.");
      setSavingSettings(false);
      return;
    }

    const settings = data as StudioSettings;

    setStudioSettings(settings);
    setSettingsLogoFile(null);
    setSavingSettings(false);
    setIsSettingsOpen(false);
  }

  async function handleCreateTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!userId) return;

    setSaving(true);
    setErrorMessage("");

    const supabase = createClient();

    let uploadedImageUrl: string | null = null;

    try {
      if (imageFile) {
        uploadedImageUrl = await uploadTicketImage(imageFile, userId);
      }
    } catch {
      setErrorMessage("Görsel yüklenirken hata oluştu.");
      setSaving(false);
      return;
    }

    const cleanPaidAmount = Number(paidAmount || 0);

    const { data: ticketData, error } = await supabase
      .from("tickets")
      .insert({
        user_id: userId,
        customer_name: customerName.trim(),
        phone: phone.trim() || null,
        work_date: workDate,
        work_time: workTime || null,
        total_price: Number(totalPrice || 0),
        paid_amount: cleanPaidAmount,
        payment_type: paymentType,
        status,
        note: note.trim() || null,
        image_url: uploadedImageUrl,
      })
      .select("id")
      .single();

    if (error || !ticketData) {
      setErrorMessage(error?.message || "Bilet oluşturulamadı.");
      setSaving(false);
      return;
    }

    if (cleanPaidAmount > 0) {
      const { error: paymentError } = await supabase
        .from("ticket_payments")
        .insert({
          ticket_id: ticketData.id,
          user_id: userId,
          amount: cleanPaidAmount,
          payment_type: paymentType,
          payment_date: initialPaymentDate,
          note: "İlk ödeme",
        });

      if (paymentError) {
        setErrorMessage(paymentError.message);
        setSaving(false);
        return;
      }
    }

    setCustomerName("");
    setPhone("");
    setWorkDate("");
    setWorkTime("");
    setTotalPrice("");
    setPaidAmount("");
    setInitialPaymentDate(getDateKey(new Date()));
    setPaymentType("nakit");
    setStatus("bekliyor");
    setNote("");
    setImageFile(null);

    await refreshAll(userId);

    setSaving(false);
  }

  function openEdit(ticket: Ticket) {
    setEditingTicket(ticket);
    setEditCustomerName(ticket.customer_name);
    setEditPhone(ticket.phone || "");
    setEditWorkDate(ticket.work_date);
    setEditWorkTime(ticket.work_time ? ticket.work_time.slice(0, 5) : "");
    setEditTotalPrice(String(ticket.total_price || ""));
    setEditPaymentType(ticket.payment_type);
    setEditStatus(ticket.status);
    setEditNote(ticket.note || "");
    setEditImageFile(null);
    setErrorMessage("");
  }

  function closeEdit() {
    setEditingTicket(null);
    setEditCustomerName("");
    setEditPhone("");
    setEditWorkDate("");
    setEditWorkTime("");
    setEditTotalPrice("");
    setEditPaymentType("nakit");
    setEditStatus("bekliyor");
    setEditNote("");
    setEditImageFile(null);
  }

  async function handleUpdateTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!userId || !editingTicket) return;

    setUpdating(true);
    setErrorMessage("");

    const supabase = createClient();

    let nextImageUrl = editingTicket.image_url;

    try {
      if (editImageFile) {
        nextImageUrl = await uploadTicketImage(editImageFile, userId);
      }
    } catch {
      setErrorMessage("Görsel yüklenirken hata oluştu.");
      setUpdating(false);
      return;
    }

    const { error } = await supabase
      .from("tickets")
      .update({
        customer_name: editCustomerName.trim(),
        phone: editPhone.trim() || null,
        work_date: editWorkDate,
        work_time: editWorkTime || null,
        total_price: Number(editTotalPrice || 0),
        payment_type: editPaymentType,
        status: editStatus,
        note: editNote.trim() || null,
        image_url: nextImageUrl,
        updated_at: new Date().toISOString(),
      })
      .eq("id", editingTicket.id)
      .eq("user_id", userId);

    if (error) {
      setErrorMessage(error.message);
      setUpdating(false);
      return;
    }

    await refreshAll(userId);

    closeEdit();
    setUpdating(false);
  }

  async function handleStatusChange(ticketId: string, nextStatus: TicketStatus) {
    if (!userId) return;

    const supabase = createClient();

    const { error } = await supabase
      .from("tickets")
      .update({
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ticketId)
      .eq("user_id", userId);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    await refreshTickets(userId);
  }

  function openPaymentForm(ticket: Ticket) {
    setPaymentTicketId(ticket.id);
    setNewPaymentAmount("");
    setNewPaymentType(ticket.payment_type);
    setNewPaymentDate(getDateKey(new Date()));
    setNewPaymentNote("");
    setEditingPayment(null);
    setErrorMessage("");
  }

  function closePaymentForm() {
    setPaymentTicketId(null);
    setNewPaymentAmount("");
    setNewPaymentType("nakit");
    setNewPaymentDate(getDateKey(new Date()));
    setNewPaymentNote("");
  }

  function openEditPayment(payment: TicketPayment) {
    setEditingPayment(payment);
    setEditPaymentRecordAmount(String(payment.amount || ""));
    setEditPaymentRecordType(payment.payment_type);
    setEditPaymentRecordDate(payment.payment_date.slice(0, 10));
    setEditPaymentRecordNote(payment.note || "");
    setPaymentTicketId(null);
    setErrorMessage("");
  }

  function closeEditPayment() {
    setEditingPayment(null);
    setEditPaymentRecordAmount("");
    setEditPaymentRecordType("nakit");
    setEditPaymentRecordDate(getDateKey(new Date()));
    setEditPaymentRecordNote("");
  }

  async function recalculateTicketPaidAmount(
    ticketId: string,
    currentUserId: string
  ) {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("ticket_payments")
      .select("amount, payment_type, payment_date, created_at")
      .eq("ticket_id", ticketId)
      .eq("user_id", currentUserId);

    if (error) {
      throw error;
    }

    const ticketPayments = data || [];

    const nextPaidAmount = ticketPayments.reduce((sum, payment) => {
      return sum + Number(payment.amount || 0);
    }, 0);

    const latestPayment = [...ticketPayments].sort((a, b) => {
      const aValue = `${a.payment_date || ""}-${a.created_at || ""}`;
      const bValue = `${b.payment_date || ""}-${b.created_at || ""}`;

      return bValue.localeCompare(aValue);
    })[0];

    const { error: ticketError } = await supabase
      .from("tickets")
      .update({
        paid_amount: nextPaidAmount,
        payment_type: latestPayment?.payment_type || "nakit",
        updated_at: new Date().toISOString(),
      })
      .eq("id", ticketId)
      .eq("user_id", currentUserId);

    if (ticketError) {
      throw ticketError;
    }
  }

  async function handleAddPayment(ticket: Ticket) {
    if (!userId) return;

    const amount = Number(newPaymentAmount || 0);

    if (amount <= 0) {
      setErrorMessage("Eklenen ödeme 0'dan büyük olmalı.");
      return;
    }

    setAddingPayment(true);
    setErrorMessage("");

    const supabase = createClient();

    const { error: paymentError } = await supabase
      .from("ticket_payments")
      .insert({
        ticket_id: ticket.id,
        user_id: userId,
        amount,
        payment_type: newPaymentType,
        payment_date: newPaymentDate,
        note: newPaymentNote.trim() || null,
      });

    if (paymentError) {
      setErrorMessage(paymentError.message);
      setAddingPayment(false);
      return;
    }

    try {
      await recalculateTicketPaidAmount(ticket.id, userId);
    } catch {
      setErrorMessage("Ödeme toplamı güncellenirken hata oluştu.");
      setAddingPayment(false);
      return;
    }

    await refreshAll(userId);

    closePaymentForm();
    setAddingPayment(false);
  }

  async function handleUpdatePayment(payment: TicketPayment) {
    if (!userId) return;

    const amount = Number(editPaymentRecordAmount || 0);

    if (amount <= 0) {
      setErrorMessage("Ödeme tutarı 0'dan büyük olmalı.");
      return;
    }

    setUpdatingPayment(true);
    setErrorMessage("");

    const supabase = createClient();

    const { error } = await supabase
      .from("ticket_payments")
      .update({
        amount,
        payment_type: editPaymentRecordType,
        payment_date: editPaymentRecordDate,
        note: editPaymentRecordNote.trim() || null,
      })
      .eq("id", payment.id)
      .eq("ticket_id", payment.ticket_id)
      .eq("user_id", userId);

    if (error) {
      setErrorMessage(error.message);
      setUpdatingPayment(false);
      return;
    }

    try {
      await recalculateTicketPaidAmount(payment.ticket_id, userId);
    } catch {
      setErrorMessage("Bilet ödeme toplamı güncellenirken hata oluştu.");
      setUpdatingPayment(false);
      return;
    }

    await refreshAll(userId);

    closeEditPayment();
    setUpdatingPayment(false);
  }

  async function handleDeletePayment(payment: TicketPayment) {
    if (!userId) return;

    const confirmed = window.confirm(
      "Bu ödeme kaydını silmek istediğine emin misin?"
    );

    if (!confirmed) return;

    setDeletingPayment(true);
    setErrorMessage("");

    const supabase = createClient();

    const { error } = await supabase
      .from("ticket_payments")
      .delete()
      .eq("id", payment.id)
      .eq("ticket_id", payment.ticket_id)
      .eq("user_id", userId);

    if (error) {
      setErrorMessage(error.message);
      setDeletingPayment(false);
      return;
    }

    try {
      await recalculateTicketPaidAmount(payment.ticket_id, userId);
    } catch {
      setErrorMessage("Bilet ödeme toplamı güncellenirken hata oluştu.");
      setDeletingPayment(false);
      return;
    }

    await refreshAll(userId);

    closeEditPayment();
    setDeletingPayment(false);
  }

  async function handleDeleteTicket(ticketId: string) {
    if (!userId) return;

    const confirmed = window.confirm("Bu bileti silmek istediğine emin misin?");

    if (!confirmed) return;

    const supabase = createClient();

    const { error } = await supabase
      .from("tickets")
      .delete()
      .eq("id", ticketId)
      .eq("user_id", userId);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    await refreshAll(userId);
  }

  async function handleLogout() {
    const supabase = createClient();

    await supabase.auth.signOut();

    router.replace("/login");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black p-6 text-white">
        <div className="rounded-3xl border border-white/10 bg-zinc-950 p-8 text-center">
          <p className="text-zinc-400">Panel yükleniyor...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white">
      {selectedDetailTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            onClick={closeTicketDetail}
            className="absolute inset-0 bg-black/80 no-print"
            aria-label="Detayı kapat"
          />

          <section className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-white/10 bg-zinc-950 p-3 text-white shadow-2xl md:p-6">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between no-print">
              <div>
                <p className="inline-flex rounded-full border border-yellow-500/30 bg-yellow-500/10 px-3 py-1 text-xs font-semibold text-yellow-300">
                  Bilet Detayı
                </p>

                <h2 className="mt-3 text-2xl font-black">
                  {selectedDetailTicket.customer_name}
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={printTicketDetail}
                  className="rounded-2xl bg-yellow-500 px-4 py-2 text-sm font-black text-black hover:bg-yellow-400"
                >
                  Yazdır
                </button>

                <button
                  onClick={closeTicketDetail}
                  className="rounded-2xl border border-red-500/30 px-4 py-2 text-sm font-bold text-red-300 hover:bg-red-500/10"
                >
                  Kapat
                </button>
              </div>
            </div>

            <div
              id="ticket-print-area"
              className="rounded-2xl bg-white p-4 text-black md:rounded-3xl md:p-8"
            >
              <div className="flex flex-col gap-5 border-b border-zinc-300 pb-5 md:flex-row md:items-center md:justify-between">
                <div>
                  {studioSettings?.logo_url && (
                    <img
                      src={studioSettings.logo_url}
                      alt="Logo"
                      className="mb-4 h-20 w-20 rounded-2xl object-contain"
                    />
                  )}

                  <p className="text-sm font-bold uppercase tracking-[0.3em] text-zinc-500">
                    {studioSettings?.studio_name || "Tattoo Ticket Solo"}
                  </p>

                  <h1 className="mt-3 text-3xl font-black">Bilet Detayı</h1>

                  <p className="mt-2 text-sm text-zinc-500">
                    Oluşturulma: {formatDate(selectedDetailTicket.created_at)}
                  </p>
                </div>

                <div className="space-y-2 text-base font-black text-zinc-900 md:text-right">
                  {studioSettings?.phone && (
                    <div className="flex items-center gap-2 md:justify-end">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-5 w-5 shrink-0 text-black"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.32 1.77.6 2.61a2 2 0 0 1-.45 2.11L8 9.7a16 16 0 0 0 6.3 6.3l1.26-1.26a2 2 0 0 1 2.11-.45c.84.28 1.71.48 2.61.6A2 2 0 0 1 22 16.92z" />
                      </svg>
                      <span>{studioSettings.phone}</span>
                    </div>
                  )}

                  {studioSettings?.instagram && (
                    <div className="flex items-center gap-2 md:justify-end">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-5 w-5 shrink-0 text-black"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="3" width="18" height="18" rx="5" />
                        <circle cx="12" cy="12" r="4" />
                        <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
                      </svg>
                      <span>{studioSettings.instagram}</span>
                    </div>
                  )}

                  {studioSettings?.address && (
                    <div className="flex items-start gap-2 md:justify-end">
                      <span className="text-lg leading-none">📍</span>
                      <span className="max-w-xs">{studioSettings.address}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">Müşteri</p>
                  <p className="mt-2 text-xl font-black">
                    {selectedDetailTicket.customer_name}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">Telefon</p>
                  <p className="mt-2 text-xl font-black">
                    {selectedDetailTicket.phone || "-"}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">İş Tarihi</p>
                  <p className="mt-2 text-xl font-black">
                    {formatDate(selectedDetailTicket.work_date)}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">İş Saati</p>
                  <p className="mt-2 text-xl font-black">
                    {formatTime(selectedDetailTicket.work_time)}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">Durum</p>
                  <p className="mt-2 text-xl font-black">
                    {statusLabels[selectedDetailTicket.status]}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">Ödeme Tipi</p>
                  <p className="mt-2 text-xl font-black">
                    {paymentLabels[selectedDetailTicket.payment_type]}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">Toplam Fiyat</p>
                  <p className="mt-2 text-2xl font-black">
                    {formatPrice(Number(selectedDetailTicket.total_price || 0))}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">Alınan Ödeme</p>
                  <p className="mt-2 text-2xl font-black">
                    {formatPrice(Number(selectedDetailTicket.paid_amount || 0))}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">Kalan Ödeme</p>
                  <p className="mt-2 text-2xl font-black">
                    {formatPrice(
                      Number(selectedDetailTicket.total_price || 0) -
                        Number(selectedDetailTicket.paid_amount || 0)
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-zinc-200 p-4">
                <p className="text-xs font-bold text-zinc-500">Ödeme Geçmişi</p>

                {(paymentsByTicketId[selectedDetailTicket.id] || []).length === 0 ? (
                  <p className="mt-3 text-sm text-zinc-500">
                    Henüz ödeme kaydı yok.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {(paymentsByTicketId[selectedDetailTicket.id] || []).map(
                      (payment) => (
                        <div
                          key={payment.id}
                          className="flex flex-col justify-between gap-1 rounded-xl border border-zinc-200 p-3 md:flex-row md:items-center"
                        >
                          <p className="font-black">
                            {formatPrice(Number(payment.amount || 0))}
                          </p>

                          <p className="text-sm text-zinc-600">
                            {formatDate(payment.payment_date)} ·{" "}
                            {paymentLabels[payment.payment_type]}
                          </p>

                          {payment.note && (
                            <p className="text-sm text-zinc-500">
                              {payment.note}
                            </p>
                          )}
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>

              {selectedDetailTicket.note && (
                <div className="mt-6 rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">Not</p>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">
                    {selectedDetailTicket.note}
                  </p>
                </div>
              )}

              {selectedDetailTicket.image_url && (
                <div className="mt-6 rounded-2xl border border-zinc-200 p-4">
                  <p className="mb-3 text-xs font-bold text-zinc-500">Görsel</p>

                  <img
                    src={selectedDetailTicket.image_url}
                    alt={`${selectedDetailTicket.customer_name} görseli`}
                    className="max-h-[520px] w-full rounded-xl object-contain"
                  />
                </div>
              )}

              {studioSettings?.consent_text && (
                <div className="mt-6 rounded-2xl border border-zinc-200 p-4">
                  <p className="text-xs font-bold text-zinc-500">
                    Müşteri Onay / Bilgilendirme Metni
                  </p>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">
                    {studioSettings.consent_text}
                  </p>
                </div>
              )}

              <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="border-t border-zinc-300 pt-4 text-center text-xs text-zinc-500">
                  Müşteri İmzası
                </div>

                <div className="border-t border-zinc-300 pt-4 text-center text-xs text-zinc-500">
                  Sanatçı / Stüdyo İmzası
                </div>
              </div>

              <div className="mt-8 border-t border-zinc-300 pt-4 text-center text-xs text-zinc-500">
                <p>
                  {studioSettings?.print_note ||
                    "Bu çıktı Tattoo Ticket Solo paneli üzerinden oluşturulmuştur."}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {editingTicket && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center p-3 md:p-4">
          <button
            onClick={closeEdit}
            className="absolute inset-0 bg-black/80"
            aria-label="Bilet düzenlemeyi kapat"
          />

          <section className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-yellow-500/30 bg-zinc-950 p-4 text-white shadow-2xl md:p-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs font-semibold text-yellow-300">
                  Bilet Düzenleme
                </p>
                <h2 className="mt-2 text-2xl font-black">
                  {editingTicket.customer_name}
                </h2>
              </div>

              <button
                onClick={closeEdit}
                className="rounded-2xl border border-white/10 px-4 py-2 text-sm font-bold text-zinc-300 hover:border-white/30"
              >
                Vazgeç
              </button>
            </div>

            <form
              onSubmit={handleUpdateTicket}
              className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-4"
            >
              <div>
                <label className="mb-2 block text-sm text-zinc-300">
                  Müşteri Adı
                </label>
                <input
                  value={editCustomerName}
                  onChange={(event) => setEditCustomerName(event.target.value)}
                  required
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-300">
                  Telefon
                </label>
                <input
                  value={editPhone}
                  onChange={(event) => setEditPhone(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-300">
                  İş Tarihi
                </label>
                <input
                  type="date"
                  value={editWorkDate}
                  onChange={(event) => setEditWorkDate(event.target.value)}
                  required
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-300">
                  İş Saati
                </label>
                <input
                  type="time"
                  value={editWorkTime}
                  onChange={(event) => setEditWorkTime(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-300">
                  Toplam Fiyat
                </label>
                <input
                  type="number"
                  min="0"
                  value={editTotalPrice}
                  onChange={(event) => setEditTotalPrice(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-300">
                  Ödeme Tipi
                </label>
                <select
                  value={editPaymentType}
                  onChange={(event) =>
                    setEditPaymentType(event.target.value as PaymentType)
                  }
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                >
                  <option value="nakit">Nakit</option>
                  <option value="kart">Kart</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-300">
                  Durum
                </label>
                <select
                  value={editStatus}
                  onChange={(event) =>
                    setEditStatus(event.target.value as TicketStatus)
                  }
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                >
                  <option value="bekliyor">Bekliyor</option>
                  <option value="yapildi">Yapıldı</option>
                  <option value="iptal">İptal</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-300">
                  Yeni Görsel
                </label>

                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    setEditImageFile(event.target.files?.[0] || null);
                  }}
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none file:mr-3 file:rounded-lg file:border-0 file:bg-yellow-500 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-black md:rounded-2xl md:px-4 md:py-3"
                />
              </div>

              <div className="lg:col-span-4">
                <label className="mb-2 block text-sm text-zinc-300">Not</label>
                <textarea
                  value={editNote}
                  onChange={(event) => setEditNote(event.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                />
              </div>

              {editingTicket.image_url && (
                <div className="lg:col-span-4">
                  <p className="mb-2 text-sm text-zinc-300">Mevcut Görsel</p>

                  <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
                    <img
                      src={editingTicket.image_url}
                      alt={`${editingTicket.customer_name} görseli`}
                      className="max-h-56 w-full object-contain md:max-h-80"
                    />
                  </div>
                </div>
              )}

              <div className="lg:col-span-4">
                <button
                  type="submit"
                  disabled={updating}
                  className="w-full rounded-xl bg-yellow-500 px-4 py-3 text-sm font-black text-black transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-50 md:rounded-2xl md:px-5 md:py-4 md:text-base"
                >
                  {updating ? "Güncelleniyor..." : "Değişiklikleri Kaydet"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            onClick={closeSettings}
            className="absolute inset-0 bg-black/80"
            aria-label="Ayarları kapat"
          />

          <section className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-white/10 bg-zinc-950 p-5 text-white shadow-2xl md:p-6">
            <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="inline-flex rounded-full border border-yellow-500/30 bg-yellow-500/10 px-3 py-1 text-xs font-semibold text-yellow-300">
                  Panel Ayarları
                </p>

                <h2 className="mt-3 text-2xl font-black">
                  Stüdyo / Sanatçı Bilgileri
                </h2>
              </div>

              <button
                onClick={closeSettings}
                className="rounded-2xl border border-red-500/30 px-4 py-2 text-sm font-bold text-red-300 hover:bg-red-500/10"
              >
                Kapat
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Stüdyo / Sanatçı Adı
                </label>
                <input
                  value={settingsStudioName}
                  onChange={(event) => setSettingsStudioName(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  placeholder="Örn: Ink Station / Tolga Tattoo"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Logo
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    setSettingsLogoFile(event.target.files?.[0] || null);
                  }}
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none file:mr-3 file:rounded-lg file:border-0 file:bg-yellow-500 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-black md:rounded-2xl md:px-4 md:py-3"
                />

                {studioSettings?.logo_url && (
                  <div className="mt-3 inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-black p-3">
                    <img
                      src={studioSettings.logo_url}
                      alt="Mevcut logo"
                      className="h-14 w-14 rounded-xl object-contain"
                    />
                    <span className="text-sm text-zinc-400">Mevcut logo</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-zinc-400">
                    Telefon
                  </label>
                  <input
                    value={settingsPhone}
                    onChange={(event) => setSettingsPhone(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                    placeholder="05..."
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm text-zinc-400">
                    Instagram
                  </label>
                  <input
                    value={settingsInstagram}
                    onChange={(event) =>
                      setSettingsInstagram(event.target.value)
                    }
                    className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                    placeholder="@studio"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Adres
                </label>
                <textarea
                  value={settingsAddress}
                  onChange={(event) => setSettingsAddress(event.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  placeholder="Stüdyo adresi..."
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Müşteri Onay / Bilgilendirme Metni
                </label>
                <textarea
                  value={settingsConsentText}
                  onChange={(event) =>
                    setSettingsConsentText(event.target.value)
                  }
                  rows={5}
                  className="w-full resize-none rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  placeholder="Müşteri, işlem ve ödeme bilgilerini kontrol ettiğini kabul eder..."
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Yazdırma Alt Notu
                </label>
                <textarea
                  value={settingsPrintNote}
                  onChange={(event) => setSettingsPrintNote(event.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  placeholder="Teşekkür ederiz..."
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="w-full rounded-xl bg-yellow-500 px-4 py-3 text-sm font-black text-black transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-50 md:rounded-2xl md:px-5 md:py-4 md:text-base"
              >
                {savingSettings ? "Kaydediliyor..." : "Ayarları Kaydet"}
              </button>
            </form>
          </section>
        </div>
      )}

      {isCalendarOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            onClick={() => setIsCalendarOpen(false)}
            className="absolute inset-0 bg-black/80"
            aria-label="Takvimi kapat"
          />

          <section className="relative max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-3xl border border-white/10 bg-zinc-950 p-3 text-white shadow-2xl md:p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="inline-flex rounded-full border border-yellow-500/30 bg-yellow-500/10 px-3 py-1 text-xs font-semibold text-yellow-300">
                  Randevu Takvimi
                </p>

                <h2 className="mt-3 text-2xl font-black md:text-3xl">
                  {getMonthTitle(calendarMonth)}
                </h2>

                <p className="mt-1 text-sm text-zinc-400">
                  İşaretli günlerde randevu bulunur. Güne tıklayınca haftalık
                  düzen aşağıda görünür.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => changeCalendarMonth(-1)}
                  className="rounded-xl border border-white/10 px-2.5 py-2 text-xs font-bold text-zinc-300 hover:border-yellow-500/40 hover:text-yellow-300 sm:rounded-2xl sm:px-4 sm:text-sm"
                >
                  Önceki Ay
                </button>

                <button
                  onClick={() => {
                    const today = new Date();
                    setCalendarMonth(today);
                    setSelectedCalendarDate(getDateKey(today));
                  }}
                  className="rounded-2xl border border-white/10 px-4 py-2 text-sm font-bold text-zinc-300 hover:border-yellow-500/40 hover:text-yellow-300"
                >
                  Bugün
                </button>

                <button
                  onClick={() => changeCalendarMonth(1)}
                  className="rounded-2xl border border-white/10 px-4 py-2 text-sm font-bold text-zinc-300 hover:border-yellow-500/40 hover:text-yellow-300"
                >
                  Sonraki Ay
                </button>

                <button
                  onClick={() => setIsCalendarOpen(false)}
                  className="rounded-2xl border border-red-500/30 px-4 py-2 text-sm font-bold text-red-300 hover:bg-red-500/10"
                >
                  Kapat
                </button>
              </div>
            </div>

            <div className="mt-4 rounded-3xl border border-white/10 bg-black p-3 md:mt-6 md:p-4">
              <div className="grid grid-cols-7 gap-2">
                {weekDayNames.map((dayName) => (
                  <div
                    key={dayName}
                    className="text-center text-xs font-bold text-zinc-500"
                  >
                    {dayName}
                  </div>
                ))}

                {getCalendarCells().map((date, index) => {
                  if (!date) {
                    return <div key={`empty-${index}`} className="min-h-14 sm:min-h-20" />;
                  }

                  const dateKey = getDateKey(date);
                  const dayTickets = getTicketsForDate(dateKey);
                  const isSelected = selectedCalendarDate === dateKey;
                  const isToday = getDateKey(new Date()) === dateKey;

                  return (
                    <button
                      key={dateKey}
                      onClick={() => setSelectedCalendarDate(dateKey)}
                      className={[
                        "min-h-20 rounded-2xl border p-3 text-left transition",
                        isSelected
                          ? "border-yellow-500/60 bg-yellow-500/10"
                          : "border-white/10 bg-zinc-950 hover:border-yellow-500/40",
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={[
                            "text-sm font-black",
                            isToday ? "text-yellow-300" : "text-white",
                          ].join(" ")}
                        >
                          {date.getDate()}
                        </span>

                        {dayTickets.length > 0 && (
                          <span className="rounded-full bg-yellow-500 px-2 py-0.5 text-xs font-black text-black">
                            {dayTickets.length}
                          </span>
                        )}
                      </div>

                      {dayTickets.length > 0 && (
                        <div className="mt-2 hidden space-y-1 sm:block">
                          {dayTickets.slice(0, 2).map((ticket) => (
                            <div
                              key={ticket.id}
                              className="truncate rounded-xl border border-white/10 bg-black px-2 py-1 text-xs text-zinc-300"
                            >
                              {formatTime(ticket.work_time)} -{" "}
                              {ticket.customer_name}
                            </div>
                          ))}

                          {dayTickets.length > 2 && (
                            <p className="text-xs text-zinc-500">
                              +{dayTickets.length - 2} daha
                            </p>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 rounded-3xl border border-white/10 bg-black p-3 md:mt-6 md:p-4">
              <div className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-xs font-semibold text-yellow-300">
                    Haftalık Düzen
                  </p>

                  <h3 className="mt-2 text-xl font-black">
                    Seçili hafta randevuları
                  </h3>
                </div>

                <p className="text-sm text-zinc-500">
                  Seçili gün: {getShortDateLabel(selectedCalendarDate)}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-7">
                {getSelectedWeekDateKeys().map((dateKey) => {
                  const dayTickets = getTicketsForDate(dateKey);
                  const isSelected = selectedCalendarDate === dateKey;

                  return (
                    <div
                      key={dateKey}
                      className={[
                        "min-h-40 rounded-2xl border p-3",
                        isSelected
                          ? "border-yellow-500/60 bg-yellow-500/10"
                          : "border-white/10 bg-zinc-950",
                      ].join(" ")}
                    >
                      <button
                        onClick={() => setSelectedCalendarDate(dateKey)}
                        className="w-full text-left"
                      >
                        <p className="text-xs text-zinc-500">
                          {getWeekdayLabel(dateKey)}
                        </p>

                        <p className="mt-1 text-sm font-black">
                          {getShortDateLabel(dateKey)}
                        </p>
                      </button>

                      <div className="mt-3 space-y-2">
                        {dayTickets.length === 0 ? (
                          <p className="text-xs text-zinc-600">Boş</p>
                        ) : (
                          dayTickets.map((ticket) => (
                            <button
                              key={ticket.id}
                              onClick={() => goToTicket(ticket.id)}
                              className="w-full rounded-xl border border-white/10 bg-black p-2 text-left text-xs hover:border-yellow-500/40"
                            >
                              <p className="font-bold text-white">
                                {formatTime(ticket.work_time)} -{" "}
                                {ticket.customer_name}
                              </p>

                              <p className="mt-1 text-zinc-500">
                                {formatPrice(Number(ticket.total_price || 0))}
                              </p>

                              <p className="mt-1 text-zinc-500">
                                {statusLabels[ticket.status]}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-white/10 bg-zinc-950/95 backdrop-blur no-print">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between md:p-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500 sm:text-xs">Tattoo Ticket Solo</p>
            <h1 className="truncate text-lg font-black sm:text-xl">
              {studioSettings?.studio_name || "Ana Panel"}
            </h1>
            <p className="mt-1 truncate text-[11px] text-zinc-500 sm:text-xs">{userEmail}</p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
            <button
              onClick={() => setIsCalendarOpen(true)}
              className="rounded-xl border border-yellow-500/30 px-2.5 py-2 text-xs font-bold text-yellow-300 hover:bg-yellow-500/10 sm:rounded-2xl sm:px-4 sm:text-sm"
            >
              📅 Takvim
            </button>

            <button
              onClick={openSettings}
              className="rounded-xl border border-white/10 px-2.5 py-2 text-xs font-bold text-zinc-300 hover:border-yellow-500/40 hover:text-yellow-300 sm:rounded-2xl sm:px-4 sm:text-sm"
            >
              ⚙️ Ayar
            </button>

            <button
              onClick={handleLogout}
              className="rounded-xl border border-white/10 px-2.5 py-2 text-xs font-bold text-zinc-300 hover:border-red-500/40 hover:text-red-300 sm:rounded-2xl sm:px-4 sm:text-sm"
            >
              Çıkış
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl p-3 md:p-6">
        {errorMessage && (
          <div className="mb-5 rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
            <p className="text-sm text-red-200">{errorMessage}</p>
          </div>
        )}

        <div className="mt-1 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-zinc-950 p-1 no-print">
          <button
            type="button"
            onClick={() => {
              setActivePanelTab("create");
              closeEdit();
              closePaymentForm();
              closeEditPayment();
            }}
            className={[
              "rounded-xl px-3 py-3 text-sm font-black transition md:rounded-2xl md:text-base",
              activePanelTab === "create"
                ? "bg-yellow-500 text-black"
                : "text-zinc-300 hover:bg-white/5 hover:text-white",
            ].join(" ")}
          >
            ➕ Bilet Oluştur
          </button>

          <button
            type="button"
            onClick={() => setActivePanelTab("tickets")}
            className={[
              "rounded-xl px-3 py-3 text-sm font-black transition md:rounded-2xl md:text-base",
              activePanelTab === "tickets"
                ? "bg-yellow-500 text-black"
                : "text-zinc-300 hover:bg-white/5 hover:text-white",
            ].join(" ")}
          >
            📋 Biletler ({tickets.length})
          </button>
        </div>

        {activePanelTab === "create" && (
          <div className="mt-4 md:mt-6">
          <section className="rounded-3xl border border-white/10 bg-zinc-950 p-4 md:p-6">
            <p className="inline-flex rounded-full border border-yellow-500/30 bg-yellow-500/10 px-3 py-1 text-xs font-semibold text-yellow-300">
              Yeni Bilet
            </p>

            <h2 className="mt-3 text-xl font-black md:mt-4 md:text-2xl">Bilet Oluştur</h2>

            <form onSubmit={handleCreateTicket} className="mt-4 space-y-3 md:mt-6 md:space-y-4">
              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Müşteri Adı
                </label>
                <input
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  required
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  placeholder="Ad Soyad"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Telefon
                </label>
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  placeholder="05..."
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-zinc-400">
                    İş Tarihi
                  </label>

                  <div className="flex gap-2">
                    <input
                      ref={workDateInputRef}
                      type="date"
                      value={workDate}
                      onChange={(event) => setWorkDate(event.target.value)}
                      required
                      className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        const dateInput = workDateInputRef.current as
                          | (HTMLInputElement & { showPicker?: () => void })
                          | null;

                        if (dateInput?.showPicker) {
                          dateInput.showPicker();
                          return;
                        }

                        dateInput?.focus();
                      }}
                      className="flex h-[50px] min-w-[54px] items-center justify-center rounded-2xl border border-yellow-500/30 bg-yellow-500/10 text-xl hover:bg-yellow-500/20"
                      title="Takvimden tarih seç"
                    >
                      📅
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm text-zinc-400">
                    İş Saati
                  </label>
                  <input
                    type="time"
                    value={workTime}
                    onChange={(event) => setWorkTime(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-zinc-400">
                    Toplam Fiyat
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={totalPrice}
                    onChange={(event) => setTotalPrice(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm text-zinc-400">
                    Alınan Ödeme
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={paidAmount}
                    onChange={(event) => setPaidAmount(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-zinc-400">
                    Ödeme Tipi
                  </label>
                  <select
                    value={paymentType}
                    onChange={(event) =>
                      setPaymentType(event.target.value as PaymentType)
                    }
                    className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  >
                    <option value="nakit">Nakit</option>
                    <option value="kart">Kart</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm text-zinc-400">
                    Ücret Alınan Tarih
                  </label>
                  <input
                    type="date"
                    value={initialPaymentDate}
                    onChange={(event) =>
                      setInitialPaymentDate(event.target.value)
                    }
                    className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Durum
                </label>
                <select
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as TicketStatus)
                  }
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                >
                  <option value="bekliyor">Bekliyor</option>
                  <option value="yapildi">Yapıldı</option>
                  <option value="iptal">İptal</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-400">Not</label>
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={4}
                  className="w-full resize-none rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3 md:text-base"
                  placeholder="İşle ilgili kısa not..."
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Görsel
                </label>

                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    setImageFile(event.target.files?.[0] || null);
                  }}
                  className="w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none file:mr-3 file:rounded-lg file:border-0 file:bg-yellow-500 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-black md:rounded-2xl md:px-4 md:py-3"
                />

                <p className="mt-2 text-xs text-zinc-500">
                  JPG, PNG veya WEBP yükleyebilirsin.
                </p>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-yellow-500 px-4 py-3 text-sm font-black text-black transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-50 md:rounded-2xl md:px-5 md:py-4 md:text-base"
              >
                {saving ? "Kaydediliyor..." : "Bileti Kaydet"}
              </button>
            </form>
          </section>
          </div>
        )}

        {activePanelTab === "tickets" && (
          <>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-3 md:gap-4 lg:grid-cols-6">
          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-3 md:rounded-3xl md:p-5">
            <p className="text-[10px] text-zinc-500 md:text-xs">Toplam</p>
            <p className="mt-1 text-xl font-black md:mt-2 md:text-3xl">{summary.totalCount}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-3 md:rounded-3xl md:p-5">
            <p className="text-[10px] text-zinc-500 md:text-xs">Bekleyen</p>
            <p className="mt-1 text-xl font-black md:mt-2 md:text-3xl">{summary.waitingCount}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-3 md:rounded-3xl md:p-5">
            <p className="text-[10px] text-zinc-500 md:text-xs">Yapıldı</p>
            <p className="mt-1 text-xl font-black md:mt-2 md:text-3xl">{summary.doneCount}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-3 md:rounded-3xl md:p-5">
            <p className="text-[10px] text-zinc-500 md:text-xs">Toplam ₺</p>
            <p className="mt-1 truncate text-sm font-black md:mt-2 md:text-2xl">
              {formatPrice(summary.totalRevenue)}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-3 md:rounded-3xl md:p-5">
            <p className="text-[10px] text-zinc-500 md:text-xs">Alınan</p>
            <p className="mt-1 truncate text-sm font-black md:mt-2 md:text-2xl">
              {formatPrice(summary.totalPaid)}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-3 md:rounded-3xl md:p-5">
            <p className="text-[10px] text-zinc-500 md:text-xs">Kalan</p>
            <p className="mt-1 truncate text-sm font-black md:mt-2 md:text-2xl">
              {formatPrice(summary.remaining)}
            </p>
          </div>
        </div>

            <div className="mt-4 md:mt-6">
          <section className="rounded-3xl border border-white/10 bg-zinc-950 p-4 md:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <p className="inline-flex rounded-full border border-yellow-500/30 bg-yellow-500/10 px-3 py-1 text-xs font-semibold text-yellow-300">
                Biletler
              </p>

              <h2 className="mt-3 text-xl font-black md:mt-4 md:text-2xl">Kayıtlı İşler</h2>
            </div>

            <div className="mt-4 rounded-3xl border border-white/10 bg-black p-3 md:mt-6 md:p-4">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-2 xl:grid-cols-5">
                <div className="col-span-2 md:col-span-2 xl:col-span-1">
                  <label className="mb-2 block text-xs text-zinc-500">
                    Arama
                  </label>

                  <input
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3"
                    placeholder="Müşteri, telefon veya not..."
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs text-zinc-500">
                    Başlangıç Tarihi
                  </label>

                  <div className="flex gap-2">
                    <input
                      ref={filterStartDateInputRef}
                      type="date"
                      value={filterStartDate}
                      onChange={(event) => setFilterStartDate(event.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        const dateInput = filterStartDateInputRef.current as
                          | (HTMLInputElement & { showPicker?: () => void })
                          | null;

                        if (dateInput?.showPicker) {
                          dateInput.showPicker();
                          return;
                        }

                        dateInput?.focus();
                      }}
                      className="flex min-w-[42px] items-center justify-center rounded-xl border border-yellow-500/30 bg-yellow-500/10 text-lg hover:bg-yellow-500/20 md:min-w-[50px] md:rounded-2xl"
                      title="Başlangıç tarihi seç"
                    >
                      📅
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-zinc-500">
                    Bitiş Tarihi
                  </label>

                  <div className="flex gap-2">
                    <input
                      ref={filterEndDateInputRef}
                      type="date"
                      value={filterEndDate}
                      onChange={(event) => setFilterEndDate(event.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        const dateInput = filterEndDateInputRef.current as
                          | (HTMLInputElement & { showPicker?: () => void })
                          | null;

                        if (dateInput?.showPicker) {
                          dateInput.showPicker();
                          return;
                        }

                        dateInput?.focus();
                      }}
                      className="flex min-w-[42px] items-center justify-center rounded-xl border border-yellow-500/30 bg-yellow-500/10 text-lg hover:bg-yellow-500/20 md:min-w-[50px] md:rounded-2xl"
                      title="Bitiş tarihi seç"
                    >
                      📅
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-zinc-500">
                    Durum
                  </label>

                  <select
                    value={filterStatus}
                    onChange={(event) =>
                      setFilterStatus(event.target.value as "all" | TicketStatus)
                    }
                    className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3"
                  >
                    <option value="all">Tümü</option>
                    <option value="bekliyor">Bekliyor</option>
                    <option value="yapildi">Yapıldı</option>
                    <option value="iptal">İptal</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-zinc-500">
                    Ödeme Tipi
                  </label>

                  <select
                    value={filterPaymentType}
                    onChange={(event) =>
                      setFilterPaymentType(
                        event.target.value as "all" | PaymentType
                      )
                    }
                    className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3"
                  >
                    <option value="all">Tümü</option>
                    <option value="nakit">Nakit</option>
                    <option value="kart">Kart</option>
                  </select>
                </div>
              </div>

              <button
                onClick={clearFilters}
                className="mt-4 rounded-2xl border border-white/10 px-4 py-2 text-sm font-bold text-zinc-300 hover:border-yellow-500/40 hover:text-yellow-300"
              >
                Filtreleri Temizle
              </button>
            </div>

            <div className="mt-4 space-y-3 md:mt-6 md:space-y-4">
              {filteredTickets.length === 0 ? (
                <div className="rounded-3xl border border-white/10 bg-black p-8 text-center">
                  <p className="text-zinc-400">
                    Bu filtrelere uygun bilet bulunamadı.
                  </p>
                </div>
              ) : (
                filteredTickets.map((ticket) => {
                  const ticketPayments = paymentsByTicketId[ticket.id] || [];
                  const remaining =
                    Number(ticket.total_price || 0) -
                    Number(ticket.paid_amount || 0);
                  const isPaymentFormOpen = paymentTicketId === ticket.id;

                  return (
                    <article
                      id={`ticket-${ticket.id}`}
                      key={ticket.id}
                      className="scroll-mt-24 rounded-3xl border border-white/10 bg-black p-4 md:p-5"
                    >
                      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-black md:text-xl">
                              {ticket.customer_name}
                            </h3>

                            <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-300">
                              {statusLabels[ticket.status]}
                            </span>

                            <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-300">
                              {paymentLabels[ticket.payment_type]}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-400 sm:text-sm">
                            <p className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2">
                              <span className="block text-[10px] uppercase tracking-wide text-zinc-600">Telefon</span>
                              {ticket.phone || "-"}
                            </p>

                            <p className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2">
                              <span className="block text-[10px] uppercase tracking-wide text-zinc-600">Tarih</span>
                              {formatDate(ticket.work_date)}
                            </p>

                            <p className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2">
                              <span className="block text-[10px] uppercase tracking-wide text-zinc-600">Saat</span>
                              {formatTime(ticket.work_time)}
                            </p>

                            <p className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2">
                              <span className="block text-[10px] uppercase tracking-wide text-zinc-600">Kalan</span>
                              <span className="font-black text-yellow-300">{formatPrice(remaining)}</span>
                            </p>
                          </div>

                          <p className="mt-2 text-xs text-zinc-500 sm:text-sm">
                            Oluşturulma: {formatDate(ticket.created_at)}
                          </p>

                          {ticket.note && (
                            <p className="mt-3 rounded-2xl border border-white/10 bg-zinc-950 p-3 text-sm text-zinc-300">
                              {ticket.note}
                            </p>
                          )}

                          {ticket.image_url && (
                            <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950">
                              <img
                                src={ticket.image_url}
                                alt={`${ticket.customer_name} görseli`}
                                className="max-h-56 w-full object-contain md:max-h-80"
                              />
                            </div>
                          )}

                          <div className="mt-3 rounded-2xl border border-white/10 bg-zinc-950 p-3 md:mt-4 md:p-4">
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-bold text-white">
                                Ödeme Geçmişi
                              </p>

                              <button
                                onClick={() =>
                                  isPaymentFormOpen
                                    ? closePaymentForm()
                                    : openPaymentForm(ticket)
                                }
                                className="rounded-xl border border-yellow-500/30 px-3 py-1 text-xs font-bold text-yellow-300 hover:bg-yellow-500/10"
                              >
                                {isPaymentFormOpen
                                  ? "Vazgeç"
                                  : "Yeni Ödeme Ekle"}
                              </button>
                            </div>

                            {ticketPayments.length === 0 ? (
                              <p className="mt-3 text-sm text-zinc-500">
                                Henüz ödeme kaydı yok.
                              </p>
                            ) : (
                              <div className="mt-3 space-y-2">
                                {ticketPayments.map((payment) => {
                                  const isEditingThisPayment =
                                    editingPayment?.id === payment.id;

                                  return (
                                    <div
                                      key={payment.id}
                                      className="rounded-xl border border-white/10 bg-black p-3 text-sm"
                                    >
                                      {isEditingThisPayment ? (
                                        <div className="space-y-3">
                                          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                            <div>
                                              <label className="mb-2 block text-xs text-zinc-400">
                                                Ödeme Tutarı
                                              </label>
                                              <input
                                                type="number"
                                                min="0"
                                                value={editPaymentRecordAmount}
                                                onChange={(event) =>
                                                  setEditPaymentRecordAmount(
                                                    event.target.value
                                                  )
                                                }
                                                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3"
                                              />
                                            </div>

                                            <div>
                                              <label className="mb-2 block text-xs text-zinc-400">
                                                Ödeme Tipi
                                              </label>
                                              <select
                                                value={editPaymentRecordType}
                                                onChange={(event) =>
                                                  setEditPaymentRecordType(
                                                    event.target
                                                      .value as PaymentType
                                                  )
                                                }
                                                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3"
                                              >
                                                <option value="nakit">
                                                  Nakit
                                                </option>
                                                <option value="kart">
                                                  Kart
                                                </option>
                                              </select>
                                            </div>

                                            <div>
                                              <label className="mb-2 block text-xs text-zinc-400">
                                                Ücret Alınan Tarih
                                              </label>
                                              <input
                                                type="date"
                                                value={editPaymentRecordDate}
                                                onChange={(event) =>
                                                  setEditPaymentRecordDate(
                                                    event.target.value
                                                  )
                                                }
                                                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3"
                                              />
                                            </div>

                                            <div>
                                              <label className="mb-2 block text-xs text-zinc-400">
                                                Ödeme Notu
                                              </label>
                                              <input
                                                value={editPaymentRecordNote}
                                                onChange={(event) =>
                                                  setEditPaymentRecordNote(
                                                    event.target.value
                                                  )
                                                }
                                                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-yellow-500/60 md:rounded-2xl md:px-4 md:py-3"
                                                placeholder="Kapora, kalan ödeme..."
                                              />
                                            </div>
                                          </div>

                                          <div className="flex flex-col gap-2 md:flex-row">
                                            <button
                                              onClick={() =>
                                                handleUpdatePayment(payment)
                                              }
                                              disabled={updatingPayment}
                                              className="w-full rounded-2xl bg-yellow-500 px-4 py-3 text-sm font-black text-black hover:bg-yellow-400 disabled:opacity-50"
                                            >
                                              {updatingPayment
                                                ? "Güncelleniyor..."
                                                : "Ödemeyi Güncelle"}
                                            </button>

                                            <button
                                              onClick={closeEditPayment}
                                              className="w-full rounded-2xl border border-white/10 px-4 py-3 text-sm font-bold text-zinc-300 hover:border-white/30"
                                            >
                                              Vazgeç
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <>
                                          <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="font-bold text-white">
                                              {formatPrice(
                                                Number(payment.amount)
                                              )}
                                            </span>

                                            <span className="text-xs text-zinc-400">
                                              {formatDate(
                                                payment.payment_date
                                              )}{" "}
                                              ·{" "}
                                              {
                                                paymentLabels[
                                                  payment.payment_type
                                                ]
                                              }
                                            </span>
                                          </div>

                                          {payment.note && (
                                            <p className="mt-2 text-xs text-zinc-500">
                                              {payment.note}
                                            </p>
                                          )}

                                          <div className="mt-3 grid grid-cols-2 gap-2">
                                            <button
                                              onClick={() =>
                                                openEditPayment(payment)
                                              }
                                              className="w-full rounded-xl border border-yellow-500/30 px-3 py-2 text-xs font-bold text-yellow-300 hover:bg-yellow-500/10"
                                            >
                                              Düzenle
                                            </button>

                                            <button
                                              onClick={() =>
                                                handleDeletePayment(payment)
                                              }
                                              disabled={deletingPayment}
                                              className="w-full rounded-xl border border-red-500/30 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                                            >
                                              {deletingPayment
                                                ? "Siliniyor..."
                                                : "Sil"}
                                            </button>
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {isPaymentFormOpen && (
                              <div className="mt-4 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 p-4">
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                  <div>
                                    <label className="mb-2 block text-xs text-zinc-400">
                                      Yeni Ödeme
                                    </label>
                                    <input
                                      type="number"
                                      min="0"
                                      value={newPaymentAmount}
                                      onChange={(event) =>
                                        setNewPaymentAmount(event.target.value)
                                      }
                                      className="w-full rounded-2xl border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none focus:border-yellow-500/60"
                                      placeholder="0"
                                    />
                                  </div>

                                  <div>
                                    <label className="mb-2 block text-xs text-zinc-400">
                                      Ödeme Tipi
                                    </label>
                                    <select
                                      value={newPaymentType}
                                      onChange={(event) =>
                                        setNewPaymentType(
                                          event.target.value as PaymentType
                                        )
                                      }
                                      className="w-full rounded-2xl border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none focus:border-yellow-500/60"
                                    >
                                      <option value="nakit">Nakit</option>
                                      <option value="kart">Kart</option>
                                    </select>
                                  </div>

                                  <div>
                                    <label className="mb-2 block text-xs text-zinc-400">
                                      Ücret Alınan Tarih
                                    </label>
                                    <input
                                      type="date"
                                      value={newPaymentDate}
                                      onChange={(event) =>
                                        setNewPaymentDate(event.target.value)
                                      }
                                      className="w-full rounded-2xl border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none focus:border-yellow-500/60"
                                    />
                                  </div>

                                  <div>
                                    <label className="mb-2 block text-xs text-zinc-400">
                                      Ödeme Notu
                                    </label>
                                    <input
                                      value={newPaymentNote}
                                      onChange={(event) =>
                                        setNewPaymentNote(event.target.value)
                                      }
                                      className="w-full rounded-2xl border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none focus:border-yellow-500/60"
                                      placeholder="Kapora, kalan ödeme..."
                                    />
                                  </div>
                                </div>

                                <button
                                  onClick={() => handleAddPayment(ticket)}
                                  disabled={addingPayment}
                                  className="mt-3 w-full rounded-2xl bg-yellow-500 px-4 py-3 text-sm font-black text-black hover:bg-yellow-400 disabled:opacity-50"
                                >
                                  {addingPayment
                                    ? "Ekleniyor..."
                                    : "Ödemeyi Ekle"}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="w-full rounded-2xl border border-white/10 bg-zinc-950 p-3 md:p-4 xl:min-w-[220px] xl:w-[220px]">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-zinc-500">Toplam</span>
                            <span className="font-bold">
                              {formatPrice(Number(ticket.total_price))}
                            </span>
                          </div>

                          <div className="mt-2 flex items-center justify-between text-sm">
                            <span className="text-zinc-500">Alınan</span>
                            <span className="font-bold">
                              {formatPrice(Number(ticket.paid_amount))}
                            </span>
                          </div>

                          <div className="mt-2 flex items-center justify-between text-sm">
                            <span className="text-zinc-500">Kalan</span>
                            <span className="font-bold text-yellow-300">
                              {formatPrice(remaining)}
                            </span>
                          </div>

                          <div className="mt-3 md:mt-4">
                            <label className="mb-2 block text-xs text-zinc-500">
                              Durum Değiştir
                            </label>

                            <select
                              value={ticket.status}
                              onChange={(event) =>
                                handleStatusChange(
                                  ticket.id,
                                  event.target.value as TicketStatus
                                )
                              }
                              className="w-full rounded-2xl border border-white/10 bg-black px-3 py-2 text-sm text-white outline-none"
                            >
                              <option value="bekliyor">Bekliyor</option>
                              <option value="yapildi">Yapıldı</option>
                              <option value="iptal">İptal</option>
                            </select>
                          </div>

                          <button
                            onClick={() => openTicketDetail(ticket)}
                            className="mt-2 w-full rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-zinc-300 hover:border-yellow-500/40 hover:text-yellow-300 md:mt-3 md:rounded-2xl md:text-sm"
                          >
                            Detay / Yazdır
                          </button>

                          <button
                            onClick={() => openEdit(ticket)}
                            className="mt-2 w-full rounded-xl border border-yellow-500/30 px-3 py-2 text-xs font-bold text-yellow-300 hover:bg-yellow-500/10 md:mt-3 md:rounded-2xl md:text-sm"
                          >
                            Düzenle
                          </button>

                          <button
                            onClick={() => handleDeleteTicket(ticket.id)}
                            className="mt-2 w-full rounded-xl border border-red-500/30 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/10 md:mt-3 md:rounded-2xl md:text-sm"
                          >
                            Sil
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
