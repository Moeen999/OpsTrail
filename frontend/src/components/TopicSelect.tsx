import type { Module, Topic } from '../types';
import { cx, fieldClass, optionClass } from './ui';

interface Props {
  value: string;
  onChange: (topicId: string) => void;
  topics: Topic[];
  modules: Module[];
  /** Label of the "no topic" option. */
  emptyLabel?: string;
  className?: string;
  disabled?: boolean;
}

/** Topic picker grouped by roadmap module ('' means "no specific topic"). */
export default function TopicSelect({ value, onChange, topics, modules, emptyLabel = 'No specific topic', className, disabled }: Props) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      className={cx(fieldClass, 'cursor-pointer', className)}
    >
      <option value="" className={optionClass}>
        {emptyLabel}
      </option>
      {modules.map((module) => {
        const list = topics.filter((topic) => topic.moduleId === module.id);
        if (list.length === 0) return null;
        return (
          <optgroup key={module.id} label={module.title}>
            {list.map((topic) => (
              <option key={topic.id} value={topic.id} className={optionClass}>
                {topic.title}
                {topic.status === 'done' ? ' ✓' : ''}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}
