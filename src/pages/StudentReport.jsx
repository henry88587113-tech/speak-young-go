// pages/StudentReport.jsx
// 학생 본인이 보는 성적표 - LearnerReport를 student 모드로 사용
import React from "react";
import { useOutletContext } from "react-router-dom";
import LearnerReport from "./LearnerReport";

export default function StudentReport() {
  const { user } = useOutletContext();
  return <LearnerReport targetUserId={user?.id} viewMode="student" />;
}