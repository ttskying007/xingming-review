/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback } from "react";
import { CITY_PRESETS, CityPreset } from "../constants/cities.ts";
import type { SavedLifeEvent, KinshipInput } from "../engine/types.ts";

export interface BirthInputState {
  birthDate: string;
  setBirthDate: React.Dispatch<React.SetStateAction<string>>;
  birthTime: string;
  setBirthTime: React.Dispatch<React.SetStateAction<string>>;
  selectedCity: CityPreset;
  setSelectedCity: React.Dispatch<React.SetStateAction<CityPreset>>;
  customLng: number;
  setCustomLng: React.Dispatch<React.SetStateAction<number>>;
  customLat: number;
  setCustomLat: React.Dispatch<React.SetStateAction<number>>;
  timeZone: string;
  setTimeZone: React.Dispatch<React.SetStateAction<string>>;
  gender: string;
  setGender: React.Dispatch<React.SetStateAction<string>>;
  maritalStatus: string;
  setMaritalStatus: React.Dispatch<React.SetStateAction<string>>;
  handleCityChange: (cityName: string) => void;
  // 新增：地理方位字段
  birthPlace: string;
  setBirthPlace: React.Dispatch<React.SetStateAction<string>>;
  // 新增：人生大事件
  lifeEvents: SavedLifeEvent[];
  setLifeEvents: React.Dispatch<React.SetStateAction<SavedLifeEvent[]>>;
  addLifeEvent: () => void;
  removeLifeEvent: (id: string) => void;
  updateLifeEvent: (id: string, patch: Partial<SavedLifeEvent>) => void;
  // 新增：客户资料手机号（命理资料校验用）
  profilePhone: string;
  setProfilePhone: React.Dispatch<React.SetStateAction<string>>;
  // 新增：六亲信息
  kinship: KinshipInput;
  setKinship: React.Dispatch<React.SetStateAction<KinshipInput>>;
  updateKinship: (patch: Partial<KinshipInput>) => void;
}

export function useBirthInput(): BirthInputState {
  const [birthDate, setBirthDate] = useState("1996-06-22");
  const [birthTime, setBirthTime] = useState("12:00");
  const [selectedCity, setSelectedCity] = useState(CITY_PRESETS[0]);
  const [customLng, setCustomLng] = useState(CITY_PRESETS[0].lng);
  const [customLat, setCustomLat] = useState(CITY_PRESETS[0].lat);
  const [timeZone, setTimeZone] = useState("Asia/Shanghai");
  const [gender, setGender] = useState("女");
  const [maritalStatus, setMaritalStatus] = useState("已婚");
  const [birthPlace, setBirthPlace] = useState(CITY_PRESETS[0].name);
  const [lifeEvents, setLifeEvents] = useState<SavedLifeEvent[]>([]);
  const [kinship, setKinship] = useState<KinshipInput>({});
  const [profilePhone, setProfilePhone] = useState("");

  const handleCityChange = useCallback((cityName: string) => {
    const city = CITY_PRESETS.find(c => c.name === cityName);
    if (city) {
      setSelectedCity(city);
      setCustomLng(city.lng);
      setCustomLat(city.lat);
      setBirthPlace(city.name);
    }
  }, []);

  const addLifeEvent = useCallback(() => {
    const newEvent: SavedLifeEvent = {
      id: Math.random().toString(36).substring(2, 9),
      year: new Date().getFullYear() - 5,
      type: "other",
      description: "",
      confidence: 0.8,
      usedForVerification: false,
    };
    setLifeEvents(prev => [...prev, newEvent]);
  }, []);

  const removeLifeEvent = useCallback((id: string) => {
    setLifeEvents(prev => prev.filter(e => e.id !== id));
  }, []);

  const updateLifeEvent = useCallback((id: string, patch: Partial<SavedLifeEvent>) => {
    setLifeEvents(prev => prev.map(e => e.id === id ? { ...e, ...patch } : e));
  }, []);

  const updateKinship = useCallback((patch: Partial<KinshipInput>) => {
    setKinship(prev => ({ ...prev, ...patch }));
  }, []);

  return {
    birthDate, setBirthDate,
    birthTime, setBirthTime,
    selectedCity, setSelectedCity,
    customLng, setCustomLng,
    customLat, setCustomLat,
    timeZone, setTimeZone,
    gender, setGender,
    maritalStatus, setMaritalStatus,
    handleCityChange,
    birthPlace, setBirthPlace,
    lifeEvents, setLifeEvents,
    addLifeEvent, removeLifeEvent, updateLifeEvent,
    kinship, setKinship, updateKinship,
    profilePhone, setProfilePhone,
  };
}

