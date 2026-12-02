import { createPerson, type Person } from "./person";

/** 같은 해에 태어난 아이들로 한 반을 만든다 */
export function createClassroom(count: number, birthYear: number): Person[] {
  const students: Person[] = [];

  for (let i = 0; i < count; i++) {
    students.push(createPerson(birthYear));
  }

  return students;
}

/** 야망이 가장 높은 학생을 찾는다 */
export function findMostAmbitious(students: Person[]): Person {
  let maxStudents = students[0];

  for (let i = 0; i < students.length; i++) {
    if (students[i].personality.ambition > maxStudents.personality.ambition) {
      maxStudents = students[i];
    }
  }

  return maxStudents;
}
