import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Save, Loader2, Upload, Calendar, Star } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";

export default function DiaryPage() {
  const { t, tCategory } = useI18n();
  const { user } = useOutletContext();
  const [content, setContent] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewResult, setReviewResult] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const queryClient = useQueryClient();

  const { data: diaries = [] } = useQuery({
    queryKey: ["diaries", user?.id],
    queryFn: () => base44.entities.Diary.filter({ user_id: user?.id }, "-created_date", 50),
    enabled: !!user?.id,
  });

  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;

  const handleSaveAndReview = async () => {
    if (wordCount < 3 || !user) return;
    setReviewing(true);
    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `You are an English diary reviewer for Korean ESL students. Review this English diary entry and provide feedback in Korean.

Diary: "${content}"

Provide JSON with:
- score (0-100)
- good_points (Korean, what they did well)
- suggestions (Korean, corrections with explanations)
- vocab_level (object with beginner/intermediate/advanced percentages summing to 100)`,
      response_json_schema: {
        type: "object",
        properties: {
          score: { type: "number" },
          good_points: { type: "string" },
          suggestions: { type: "string" },
          vocab_level: {
            type: "object",
            properties: {
              beginner: { type: "number" },
              intermediate: { type: "number" },
              advanced: { type: "number" },
            }
          }
        }
      }
    });

    setReviewResult(res);

    await base44.entities.Diary.create({
      user_id: user.id,
      date: format(new Date(), "yyyy-MM-dd"),
      content,
      word_count: wordCount,
      ai_score: res.score,
      ai_good_points: res.good_points,
      ai_suggestions: res.suggestions,
      vocab_level: res.vocab_level,
    });

    queryClient.invalidateQueries({ queryKey: ["diaries"] });
    setReviewing(false);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setReviewing(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    const extracted = await base44.integrations.Core.InvokeLLM({
      prompt: "Extract the handwritten English text from this image. Return only the text content.",
      file_urls: [file_url],
    });
    setContent(extracted);
    setReviewing(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-black text-primary mb-2">{t("diary.title")}</h1>
      <p className="text-muted-foreground mb-8">{t("diary.subtitle")}</p>

      <Tabs defaultValue="write">
        <TabsList className="mb-6">
          <TabsTrigger value="write">{t("diary.tabWrite")}</TabsTrigger>
          <TabsTrigger value="history">{t("diary.tabHistory")}</TabsTrigger>
          <TabsTrigger value="photo">{t("diary.tabPhoto")}</TabsTrigger>
        </TabsList>

        <TabsContent value="write">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <div className="bg-white rounded-2xl p-6 border border-border">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-semibold text-primary">{format(new Date(), "yyyy년 M월 d일")}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{wordCount} words</span>
                </div>
                <Textarea
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  placeholder="Write your English diary here... (최소 3문장)"
                  className="min-h-[250px] rounded-xl resize-none text-base"
                />
                <Button
                  onClick={handleSaveAndReview}
                  disabled={wordCount < 3 || reviewing}
                  className="mt-4 w-full rounded-xl bg-secondary hover:bg-secondary/90 text-white"
                >
                  {reviewing ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> {t("diary.aiReviewing")}</>
                  ) : (
                    <><Save className="w-4 h-4 mr-2" /> {t("diary.saveAndReview")}</>
                  )}
                </Button>
              </div>
            </div>

            {reviewResult && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                <div className="bg-white rounded-2xl p-6 border border-border">
                  <h3 className="font-bold text-primary mb-4">{t("diary.aiResult")}</h3>
                  <div className="flex items-center justify-center mb-6">
                    <div className="w-28 h-28 rounded-full border-4 border-secondary flex items-center justify-center">
                      <span className="text-3xl font-black text-secondary">{reviewResult.score}</span>
                    </div>
                  </div>
                  <div className="bg-green-50 rounded-xl p-4 mb-3">
                    <p className="text-sm font-bold text-green-700 mb-1">{t("diary.goodPoints")}</p>
                    <p className="text-sm text-green-600">{reviewResult.good_points}</p>
                  </div>
                  <div className="bg-red-50 rounded-xl p-4 mb-3">
                    <p className="text-sm font-bold text-red-600 mb-1">{t("diary.suggestions")}</p>
                    <p className="text-sm text-red-500">{reviewResult.suggestions}</p>
                  </div>
                  {reviewResult.vocab_level && (
                    <div className="bg-muted rounded-xl p-4">
                      <p className="text-sm font-bold text-primary mb-2">{t("diary.vocabLevel")}</p>
                      <div className="space-y-2">
                        {[
                          { label: t("levels.b.title"), value: reviewResult.vocab_level.beginner, color: "bg-blue-400" },
                          { label: t("levels.i.title"), value: reviewResult.vocab_level.intermediate, color: "bg-green-400" },
                          { label: t("levels.a.title"), value: reviewResult.vocab_level.advanced, color: "bg-purple-400" },
                        ].map(v => (
                          <div key={v.label} className="flex items-center gap-2">
                            <span className="text-xs w-8">{v.label}</span>
                            <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                              <div className={`h-full ${v.color} rounded-full`} style={{ width: `${v.value}%` }} />
                            </div>
                            <span className="text-xs font-bold">{v.value}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="history">
          <div className="space-y-4">
            {diaries.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">{t("diary.empty")}</div>
            ) : (
              diaries.map(diary => (
                <div key={diary.id} className="bg-white rounded-2xl p-6 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-primary">{diary.date}</span>
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-secondary" />
                      <span className="text-sm font-bold text-secondary">{diary.ai_score}점</span>
                    </div>
                  </div>
                  <p className="text-sm text-foreground/80 leading-relaxed">{diary.content}</p>
                  {diary.ai_good_points && (
                    <div className="mt-3 bg-green-50 rounded-xl p-3">
                      <p className="text-xs text-green-600">{diary.ai_good_points}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="photo">
          <div className="bg-white rounded-2xl p-8 border border-border text-center">
            <Upload className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-bold text-primary mb-2">{t("diary.handTitle")}</h3>
            <p className="text-sm text-muted-foreground mb-6">{t("diary.handDesc")}</p>
            <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" id="photo-upload" />
            <label htmlFor="photo-upload">
              <Button asChild variant="outline" className="rounded-xl cursor-pointer">
                <span>{t("diary.choosePhoto")}</span>
              </Button>
            </label>
            {reviewing && (
              <div className="mt-6 flex items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> {t("diary.ocr")}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}