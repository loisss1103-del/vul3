import React from 'react';
import { useAuth } from '../AuthContext';
import { auth } from '../firebase';
import { signOut, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Mic, LogIn, LogOut, User as UserIcon, Sparkles, FolderPlus } from 'lucide-react';

interface NavbarProps {
  onUploadClick: () => void;
}

export function Navbar({ onUploadClick }: NavbarProps) {
  const { user, profile } = useAuth();
  const [loginError, setLoginError] = React.useState<string | null>(null);

  const handleLogin = async () => {
    setLoginError(null);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error('Login failed', error);
      if (error.code === 'auth/popup-blocked') {
        setLoginError('登入視窗被阻擋了！請允許彈出視窗，或點擊右上角「新分頁」再登入。');
      } else if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
        // User closed the popup
      } else {
        setLoginError(`登入失敗：${error.message}`);
      }
    }
  };

  const handleLogout = () => signOut(auth);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-[#FF6B6B] rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-sm">
            🎙️
          </div>
          <span className="text-xl font-bold tracking-tight hidden sm:block">
            小學聲 <span className="text-[#FF6B6B]">Podcast</span>
          </span>
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <Button 
                variant="ghost" 
                className="hidden md:flex items-center gap-2 text-gray-600 hover:text-[#4D96FF]"
                onClick={() => (window as any).openAIInterview?.()}
              >
                <Sparkles className="w-4 h-4" /> AI 訪談
              </Button>

              <Button 
                variant="ghost" 
                className="hidden md:flex items-center gap-2 text-gray-600 hover:text-[#6BCB77]"
                onClick={() => (window as any).openSeriesDialog?.()}
              >
                <FolderPlus className="w-4 h-4" /> 創建系列
              </Button>

              <Button 
                variant="ghost" 
                className="hidden md:flex items-center gap-2 text-gray-600 hover:text-[#FF6B6B]"
                onClick={onUploadClick}
              >
                <Mic className="w-4 h-4" /> 我要上傳
              </Button>
              
              <DropdownMenu>
                <DropdownMenuTrigger>
                  <Avatar className="w-9 h-9 cursor-pointer border-2 border-transparent hover:border-[#FFD93D] transition-all">
                    <AvatarImage src={profile?.photoURL} />
                    <AvatarFallback>{profile?.displayName?.[0]}</AvatarFallback>
                  </Avatar>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <div className="px-2 py-1.5 text-sm font-medium border-b mb-1">
                    {profile?.displayName}
                  </div>
                  <DropdownMenuItem className="cursor-pointer">
                    <UserIcon className="mr-2 w-4 h-4" /> 個人檔案
                  </DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer text-red-500 focus:text-red-500" onClick={handleLogout}>
                    <LogOut className="mr-2 w-4 h-4" /> 登出
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <div className="flex flex-col items-end relative">
              <Button 
                onClick={handleLogin}
                className="rounded-full bg-[#FFD93D] text-[#2D2D2D] hover:bg-[#ffcf00] font-bold"
              >
                <LogIn className="mr-2 w-4 h-4" /> 登入
              </Button>
              {loginError && (
                <span className="text-[10px] text-red-500 absolute -bottom-5 right-0 whitespace-nowrap bg-white/80 px-2 py-0.5 rounded shadow-sm">
                  {loginError}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
