// Класс, который представляет начинающего специалиста
class Beginner {
    constructor(name) {
        this.name = name;
        this.knowledgeLevel = 0;
        this.portfolio = [];
        this.confidence = 0;
        this.interviewReady = false;
    }

    // Метод для увеличения уровня знаний с визуализацией
    learn(topic, progress) {
        this.knowledgeLevel += 1;
        console.log(`- 🧠 ${this.name} изучает: ${topic}`);
        console.log(`   Прогресс знаний: ${progress(this.knowledgeLevel)}`);
    }

    // Метод для работы над проектом с визуализацией
    workOnProject(project, progress) {
        this.portfolio.push(project);
        console.log(`\n👷‍♂️ ${this.name} начал работу над проектом "${project.projectName}".`);
        console.log(`   Успех проекта: ${progress(this.portfolio.length * 5)}`);
    }

    // Метод для прохождения собеседования с эмоциональным откликом
    passInterview() {
        if (this.knowledgeLevel >= 15 && this.confidence >= 9) {
            this.interviewReady = true;
            return `🎉 Поздравляем! ${this.name} прошёл собеседование. Оффер в кармане! 💼`;
        }
        return `😟 ${this.name} ещё не готов. Продолжаем подготовку.`;
    }
}

// Класс, который представляет опытного ментора
class Mentor {
    constructor(name) {
        this.name = name;
    }

    // Метод для визуализации прогресса
    progressBar(value, total = 15) {
        const filled = '█'.repeat(Math.floor(value / total * 10));
        const empty = '░'.repeat(10 - filled.length);
        return `[${filled}${empty}] ${Math.floor(value / total * 100)}%`;
    }

    // Метод, который запускает программу менторства
    startMentorship(beginner) {
        console.log(`\n${this.name} начинает менторскую программу с ${beginner.name}. Цель: уровень сеньора за 1 год.`);
        console.log("------------------------------------------");

        // Квартал 1: Фундамент
        console.log("\n🚀 Квартал 1: Заложение фундамента. Базовые концепции и структуры данных.");
        beginner.learn("Глубокое понимание 'this'", this.progressBar);
        beginner.learn("Основы асинхронности", this.progressBar);
        beginner.learn("Базовые алгоритмы", this.progressBar);
        console.log("💡 Ментор: 'Смотри на собеседование как на игру, которую можно выиграть.'");

        // Квартал 2: Рост
        console.log("\n📈 Квартал 2: Углубление. Паттерны проектирования и первый проект.");
        beginner.learn("Продвинутые алгоритмы", this.progressBar);
        beginner.learn("Паттерны проектирования", this.progressBar);
        beginner.workOnProject({ projectName: "Система инвентаризации" }, this.progressBar);
        console.log("🚀 Ментор: 'Твой первый проект - это твой билет на интервью.'");

        // Квартал 3: Уровень сеньора
        console.log("\n🎯 Квартал 3: Уровень сеньора. Освоение системного дизайна и лидерских качеств.");
        beginner.learn("Принципы системного дизайна", this.progressBar);
        beginner.learn("Лидерство и менторство", this.progressBar);
        beginner.workOnProject({ projectName: "Управление готовкой" }, this.progressBar);
        console.log("🔥 Ментор: 'Ты уже не просто кодер, ты архитектор.'");

        // Квартал 4: Финальная подготовка
        console.log("\n🏆 Квартал 4: Финальный рывок. Мок-интервью и шлифовка навыков.");
        console.log("- 🗣️ Ментор проводит серию мок-интервью.");
        console.log("- ✨ Оттачиваем презентацию портфолио.");
        
        beginner.confidence = 10;
        
        console.log("------------------------------------------");
        const result = beginner.passInterview();
        console.log(result);
        if (beginner.interviewReady) {
            console.log("🎉 Годичный путь успешно завершен. Поздравляю! 🎉");
        }
    }
}

// Класс идеального специалиста остаётся конечной целью, его менять не нужно.
class IdealSpecialist {
    constructor(yearsOfExperience) {
        this.experience = yearsOfExperience;
        this.technicalSkills = {
            javascriptProficiency: {
                coreConcepts: ['this context', 'Closures', 'Prototypal inheritance'],
                asynchronousProgramming: ['Event Loop', 'Promises', 'async/await'],
                designPatterns: ['Singleton', 'Factory', 'Observer']
            },
            dataStructures: ['Hash Table', 'Graph', 'Binary Tree'],
            algorithmComplexity: ['O(n)', 'O(log n)', 'O(1)'],
            systemDesign: {
                concepts: ['Microservices', 'Load Balancing', 'Databases'],
                experience: 'Designing large-scale, distributed systems'
            }
        };
        this.ecosystemKnowledge = {   упо
            frameworks: ['React (mastery)', 'Vue', 'Angular'],
            buildTools: ['Webpack', 'Vite', 'Babel'],
            testing: ['Jest', 'Cypress', 'TDD']
        };
        this.softSkills = {
            communication: 'Structured and Clear',
            leadership: 'Mentoring, Conflict Resolution, Driving Projects',
            problemSolving: 'Analytical and Persistent'
        };
        this.professionalTraits = {
            ownership: true,
            growthMindset: true,
            dataDriven: true,
            stressResilience: true
        };
        this.learningMethodologies = [
            'Retrieval Practice', 'Interleaving', 'Spaced Practice', 'Elaboration', 'Generation'
        ];
        this.cliftonStrengths = ['Strategic', 'Achiever', 'Learner'];
        this.portfolio = [
            { projectName: 'Система инвентаризации', kpis: { achieved: ['Повышена скорость поиска'] } },
            { projectName: 'Управление готовкой', kpis: { achieved: ['Время на составление списка сократилось'] } }
        ];
    }
}

// Запускаем симуляцию
const mentor = new Mentor("Идеальный ментор");
const beginner = new Beginner("Алексей");

mentor.startMentorship(beginner);