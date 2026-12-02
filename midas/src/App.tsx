import { useState } from "react";
import { createClassroom, findMostAmbitious } from "./engine/classroom";
import { getAge, nextMonth, type GameDate } from "./engine/date";
import type { Person } from "./engine/person";

function App() {
  const [students, setStudents] = useState<Person[]>([]);
  const [date, setDate] = useState<GameDate>({ year: 412, month: 1 });

  return (
    <main style={{ padding: 24, fontFamily: "sans-serif" }}>
      <h1>MIDAS 관찰 모드</h1>
      <h2>
        하력 {date.year}년 {date.month}월
      </h2>
      <button onClick={() => setStudents(createClassroom(25, 400))}>
        새 반 만들기 (25명)
      </button>{" "}
      <button onClick={() => setDate(nextMonth(date))}>한 달 진행</button>

      {students.length > 0 && (
        <p>
          이 반에서 야망이 가장 큰 아이: {findMostAmbitious(students).name} (
          {findMostAmbitious(students).personality.ambition})
        </p>
      )}

      <table style={{ marginTop: 16, borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={cell}>id</th>
            <th style={cell}>이름</th>
            <th style={cell}>출생</th>
            <th style={cell}>나이</th>
            <th style={cell}>세뇌도</th>
            <th style={cell}>양심</th>
            <th style={cell}>생존</th>
            <th style={cell}>야망</th>
            <th style={cell}>유대</th>
          </tr>
        </thead>
        <tbody>
          {students.map((p) => (
            <tr key={p.id}>
              <td style={cell}>{p.id}</td>
              <td style={cell}>{p.name}</td>
              <td style={cell}>
                {p.birthYear}년 {p.birthMonth}월
              </td>
              <td style={cell}>{getAge(p, date)}</td>
              <td style={cell}>{p.personality.indoctrination}</td>
              <td style={cell}>{p.personality.conscience}</td>
              <td style={cell}>{p.personality.survival}</td>
              <td style={cell}>{p.personality.ambition}</td>
              <td style={cell}>{p.personality.bond}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

const cell = { border: "1px solid #888", padding: "4px 8px" };

export default App;
