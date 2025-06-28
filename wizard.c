#include <stdio.h>
#include <string.h>
#include <ctype.h>
#include <semaphore.h>
#include "dungeon_info.h"
#include "dungeon_settings.h"
#include <sys/mman.h>
#include <fcntl.h>

struct Dungeon *dungeon;
sem_t *lever;

void decode_spell() {
	int key = dungeon->barrier.spell[0] % 26;
	int i = 1;

	while (i < SPELL_BUFFER_SIZE - 1 && dungeon->barrier.spell[i]; i++)  {
		char ch = dungeon->barrier.spell[i];
		if (isalpha(ch)) {
			char base = isupper(ch) ? 'A' : 'a';
			dungeon->wizard.spell[i-1] = (ch - base- key +26) % 26 + base;
		}
		else {
			dungeon->wizard.spell[i-1] = ch;
		}
	}
	dungeon->wizard.speell[i-1] = '\0';
}

