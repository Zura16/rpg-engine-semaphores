
//Wizard character process - handles the decoding of spell and lever operations.
#include <stdio.h>
#include <string.h>
#include <ctype.h>
#include <semaphore.h>
#include "dungeon_info.h"
#include "dungeon_settings.h"
#include <sys/mman.h>
#include <fcntl.h>

//Declaring pointers to struct dungeon and semaphores.
struct Dungeon *dungeon;
sem_t *lever;

//Decoding the caesar cipher using the first character as a key.
void decode_spell() {
	int key = dungeon->barrier.spell[0] % 26;
	int i = 1;

	for (i = 1; i <  SPELL_BUFFER_SIZE - 1 && dungeon->barrier.spell[i]; i++)  {
		char ch = dungeon->barrier.spell[i];
		if (isalpha(ch)) {
			char base = isupper(ch) ? 'A' : 'a';
			//reverse caesar shift with modulo wrapping
			dungeon->wizard.spell[i-1] = (ch - base- key +26) % 26 + base;
		}
		else {
			//Copying non-alphabetic characters directly
			dungeon->wizard.spell[i-1] = ch;
		}
	}
	dungeon->wizard.spell[i-1] = '\0';
}

//Signal handlers for the spell decoding anf semaphores
void wizard_signal_handling(int sign) {
	if(sign == DUNGEON_SIGNAL) {
		decode_spell();
		printf("Wizard decoded: %s\n", dungeon->wizard.spell);
	}
	else if(sign == SEMAPHORE_SIGNAL) {
		sem_wait(lever);
		printf("Wizard holding lever!\n");

		int i = 0;
		while (i<4) {
			if (dungeon->spoils[i] != '\0') {
				i++;
			} else {
				usleep(100000); //to prevent busy waiting.
			}
		}
		sem_post(lever);
		printf("Wizard released lever!\n");
	}
}

//POSIX signal handler wrapper.
void signal_wrapper(int sign, siginfo_t *info, void *ucontext) {
	(void)info;	//explicitly mark unused function parameters
	(void)ucontext; //explicitly mark unused function parameters.
	wizard_signal_handling(sign);
}

int main() {
	//Initialization of shared memory
	int shm_fd = shm_open(dungeon_shm_name, O_RDWR, 0666);
	dungeon = mmap(NULL, sizeof(struct Dungeon), PROT_READ | PROT_WRITE, MAP_SHARED, shm_fd, 0);
	//Initialization of semaphore
	lever = sem_open(dungeon_lever_two, O_RDWR);
	//Configuring siganl handlers
	struct sigaction sa = {
		.sa_sigaction = signal_wrapper,
		.sa_flags = SA_SIGINFO
	};
	sigaction(DUNGEON_SIGNAL, &sa, NULL);
	sigaction(SEMAPHORE_SIGNAL, &sa, NULL);
	//This is the main loop to wait for the signals
	while(dungeon->running) {
		pause();
	}
	//Just cleanup resources
	munmap(dungeon, sizeof(struct Dungeon));
	close(shm_fd);
	return 0;
}
