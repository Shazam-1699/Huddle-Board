import { Route, Routes } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import { JoinScreen } from "./pages/JoinScreen";
import { BoardView } from "./pages/BoardView";

export default function App() {
  return (
    <ThemeProvider>
      <Routes>
        <Route path="/" element={<JoinScreen />} />
        <Route path="/board/:code" element={<BoardView />} />
      </Routes>
    </ThemeProvider>
  );
}
