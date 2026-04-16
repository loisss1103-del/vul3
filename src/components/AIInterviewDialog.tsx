import React, { useState, useRef, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { ScrollArea } from './ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { useAuth } from '../AuthContext';
import { GoogleGenAI, Modality } from "@google/genai";
import { Mic, Send, Sparkles, Loader2, Play, Save, Headphones, CheckCircle2, Volume2, Square, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';

interface Message {
  role: 'user' | 'model';
  text: string;
  audioUrl?: string;
  audioBlob?: Blob;
}

interface AIInterviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Helper to play PCM audio from Gemini TTS
const playPCMAudio = async (base64Data: string) => {
  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  const binaryString = atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / 32768.0;
  }

  const audioBuffer = audioCtx.createBuffer(1, float32.length, 24000);
  audioBuffer.getChannelData(0).set(float32);

  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioCtx.destination);
  source.start();
  return new Promise((resolve) => {
    source.onended = () => {
      audioCtx.close();
      resolve(true);
    };
  });
};

export function AIInterviewDialog({ open, onOpenChange }: AIInterviewDialogProps) {
  const { user, profile } = useAuth();
  const [topic, setTopic] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isCreatingPodcast, setIsCreatingPodcast] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        handleAudioInput(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error accessing microphone', error);
      alert('無法存取麥克風，請檢查權限。');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleAudioInput = async (blob: Blob) => {
    setIsGenerating(true);
    const reader = new FileReader();
    reader.readAsDataURL(blob);
    reader.onloadend = async () => {
      const base64Audio = (reader.result as string).split(',')[1];
      
      try {
        // Use Gemini to transcribe and respond
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: [
            ...messages.map(m => ({ role: m.role, parts: [{ text: m.text }] })),
            {
              role: 'user',
              parts: [
                { inlineData: { data: base64Audio, mimeType: 'audio/webm' } },
                { text: "請先幫我把這段錄音轉成文字，然後以播客主持人的身份回應我。請用 JSON 格式回答：{ \"transcription\": \"你說的話\", \"response\": \"主持人的回答\" }" }
              ]
            }
          ],
          config: {
            responseMimeType: "application/json",
          }
        });

        const result = JSON.parse(response.text);
        const userMsg: Message = { 
          role: 'user', 
          text: result.transcription, 
          audioUrl: URL.createObjectURL(blob),
          audioBlob: blob
        };
        const aiMsg: Message = { role: 'model', text: result.response };
        
        setMessages(prev => [...prev, userMsg, aiMsg]);
        speakResponse(result.response);
      } catch (error) {
        console.error('Gemini audio processing error', error);
      } finally {
        setIsGenerating(false);
      }
    };
  };

  const speakResponse = async (text: string) => {
    setIsSpeaking(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: `用親切的口吻說：${text}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        await playPCMAudio(base64Audio);
      }
    } catch (error) {
      console.error('TTS error', error);
    } finally {
      setIsSpeaking(false);
    }
  };

  const handleStart = async () => {
    if (!topic) return;
    setIsGenerating(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `你是一個友善的播客主持人，正在訪談一位國小學生。訪談主題是「${topic}」。請用親切且鼓勵的口吻開始訪談，並問一個有趣的問題。`,
      });
      const aiText = response.text || '你好！很高興能跟你聊聊這個主題。';
      setMessages([{ role: 'model', text: aiText }]);
      speakResponse(aiText);
    } catch (error) {
      console.error('Gemini error', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendText = async () => {
    if (!input || isGenerating) return;
    const userMsg: Message = { role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsGenerating(true);

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          ...messages.map(m => ({ role: m.role, parts: [{ text: m.text }] })),
          { role: 'user', parts: [{ text: input }] }
        ],
        config: {
          systemInstruction: "你是一個友善的播客主持人，正在訪談一位國小學生。請保持對話生動有趣，並適時給予讚美。回答要簡短。",
        }
      });

      const aiText = response.text || '太棒了！';
      setMessages(prev => [...prev, { role: 'model', text: aiText }]);
      speakResponse(aiText);
    } catch (error) {
      console.error('Gemini error', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGeneratePodcast = async () => {
    if (messages.length < 2) return;
    setIsCreatingPodcast(true);
    try {
      // For the final version, we use the high-quality multi-speaker TTS to ensure a consistent listening experience
      const script = messages.map(m => `${m.role === 'model' ? '主持人' : profile?.displayName || '同學'}: ${m.text}`).join('\n');
      const prompt = `TTS the following conversation between 主持人 and ${profile?.displayName || '同學'}:\n${script}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: '主持人',
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } }
                },
                {
                  speaker: profile?.displayName || '同學',
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
                }
              ]
            }
          }
        }
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const binary = atob(base64Audio);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const blob = new Blob([bytes], { type: 'audio/wav' });
        setAudioUrl(URL.createObjectURL(blob));
      }
    } catch (error) {
      console.error('TTS error', error);
    } finally {
      setIsCreatingPodcast(false);
    }
  };

  const handleSave = async () => {
    if (!audioUrl || !user) return;
    try {
      await addDoc(collection(db, 'podcasts'), {
        title: `與 AI 的訪談：${topic}`,
        description: `這是一場關於「${topic}」的 AI 訪談錄音。`,
        category: 'AI 訪談',
        audioUrl: audioUrl,
        authorUid: user.uid,
        authorName: profile?.displayName || '匿名同學',
        duration: 120,
        likesCount: 0,
        createdAt: new Date().toISOString(),
      });
      onOpenChange(false);
      reset();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'podcasts');
    }
  };

  const reset = () => {
    setTopic('');
    setMessages([]);
    setAudioUrl(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] h-[80vh] flex flex-col rounded-3xl overflow-hidden p-0">
        <DialogHeader className="p-6 border-b bg-[#F9FAFB]">
          <DialogTitle className="text-2xl font-bold flex items-center gap-2">
            <Sparkles className="text-[#4D96FF]" /> AI 訪談錄音室
          </DialogTitle>
          <DialogDescription>
            直接說話錄音，AI 會聽你的聲音並回答你喔！
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 flex flex-col overflow-hidden">
          {messages.length === 0 ? (
            <div className="p-10 flex flex-col items-center justify-center h-full text-center space-y-6">
              <div className="w-20 h-20 bg-[#4D96FF]/10 rounded-full flex items-center justify-center">
                <Headphones className="w-10 h-10 text-[#4D96FF]" />
              </div>
              <div className="space-y-2 w-full max-w-sm">
                <Label htmlFor="topic" className="text-lg font-bold">你想聊什麼主題？</Label>
                <Input 
                  id="topic" 
                  placeholder="例如：我的暑假生活、最喜歡的科學實驗..." 
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="h-12 rounded-xl border-2 text-center"
                />
              </div>
              <Button 
                onClick={handleStart} 
                disabled={!topic || isGenerating}
                className="h-12 px-10 rounded-full bg-[#4D96FF] hover:bg-[#3b82f6] font-bold text-lg"
              >
                {isGenerating ? <Loader2 className="animate-spin mr-2" /> : <Mic className="mr-2" />}
                開始訪談
              </Button>
            </div>
          ) : (
            <>
              <ScrollArea className="flex-1 p-6" ref={scrollRef}>
                <div className="space-y-6">
                  {messages.map((m, i) => (
                    <div key={i} className={`flex ${m.role === 'model' ? 'justify-start' : 'justify-end'}`}>
                      <div className={`flex gap-3 max-w-[85%] ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                        <Avatar className="w-9 h-9 shrink-0 border shadow-sm">
                          <AvatarImage src={m.role === 'model' ? undefined : profile?.photoURL} />
                          <AvatarFallback className={m.role === 'model' ? 'bg-[#4D96FF] text-white' : ''}>
                            {m.role === 'model' ? 'AI' : profile?.displayName?.[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col gap-1.5">
                          <div className={`p-4 rounded-2xl text-sm shadow-sm ${
                            m.role === 'model' ? 'bg-white border text-gray-800 rounded-tl-none' : 'bg-[#4D96FF] text-white rounded-tr-none'
                          }`}>
                            <p className="leading-relaxed">{m.text}</p>
                            {m.audioUrl && (
                              <div className="mt-3 pt-3 border-t border-white/20">
                                <audio src={m.audioUrl} controls className="h-8 w-full max-w-[200px]" />
                              </div>
                            )}
                          </div>
                          {m.role === 'model' && i === messages.length - 1 && isSpeaking && (
                            <div className="flex items-center gap-1.5 text-xs text-[#4D96FF] font-medium px-1">
                              <Volume2 className="w-3.5 h-3.5 animate-pulse" /> AI 正在說話...
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {isGenerating && (
                    <div className="flex justify-start">
                      <div className="bg-gray-50 border p-3 rounded-2xl rounded-tl-none">
                        <Loader2 className="w-5 h-5 animate-spin text-[#4D96FF]" />
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>

              <div className="p-4 border-t bg-white">
                {audioUrl ? (
                  <div className="flex flex-col items-center gap-4 py-2">
                    <div className="flex items-center gap-2 text-green-600 font-bold">
                      <CheckCircle2 className="w-5 h-5" /> 播客製作完成！
                    </div>
                    <div className="flex gap-2 w-full">
                      <Button variant="outline" className="flex-1 rounded-full" onClick={() => window.open(audioUrl)}>
                        <Play className="mr-2 w-4 h-4" /> 試聽
                      </Button>
                      <Button className="flex-1 rounded-full bg-[#6BCB77] hover:bg-[#5bb866]" onClick={handleSave}>
                        <Save className="mr-2 w-4 h-4" /> 儲存並發佈
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-center gap-4">
                      {isRecording ? (
                        <div className="flex flex-col items-center gap-2">
                          <Button 
                            size="lg"
                            variant="destructive"
                            className="rounded-full h-16 w-16 shadow-lg animate-pulse"
                            onClick={stopRecording}
                          >
                            <Square className="w-8 h-8 fill-current" />
                          </Button>
                          <span className="text-sm font-bold text-red-500 animate-bounce">正在錄音中...</span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <Button 
                            size="lg"
                            className="rounded-full h-16 w-16 bg-[#4D96FF] hover:bg-[#3b82f6] shadow-lg"
                            onClick={startRecording}
                            disabled={isGenerating || isSpeaking}
                          >
                            <Mic className="w-8 h-8" />
                          </Button>
                          <span className="text-sm font-bold text-gray-500">按一下開始說話</span>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <Input 
                        placeholder="或者用打字的..." 
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
                        className="rounded-full h-11"
                        disabled={isRecording || isGenerating}
                      />
                      <Button 
                        size="icon" 
                        className="rounded-full h-11 w-11 shrink-0" 
                        onClick={handleSendText} 
                        disabled={isGenerating || isRecording || !input}
                      >
                        <Send className="w-5 h-5" />
                      </Button>
                    </div>

                    <Button 
                      variant="outline" 
                      className="w-full rounded-full border-[#4D96FF] text-[#4D96FF] hover:bg-[#4D96FF]/5"
                      onClick={handleGeneratePodcast}
                      disabled={isCreatingPodcast || messages.length < 2 || isSpeaking || isRecording}
                    >
                      {isCreatingPodcast ? <Loader2 className="animate-spin mr-2" /> : <Sparkles className="mr-2" />}
                      結束訪談並生成播客音檔
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

